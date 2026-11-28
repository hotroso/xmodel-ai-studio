import { useState, useEffect, useRef } from 'react';
import { GenerationState, CharacterProfile, Scene, Shot, Outfit, QueueItem } from '../types';
import { geminiService } from '../services/geminiService';
import { persistenceService } from '../services/persistenceService';
import { storageService } from '../services/storageService';

const GENERATION_DELAY_MS = 3000;
const QUEUE_SYNC_INTERVAL = 3000;
const WORKER_ID = `worker_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

export const useQueue = (
  scenes: Scene[],
  profiles: CharacterProfile[],
  activeProfileId: string,
  updateActiveProfile: (profile: CharacterProfile) => void,
  userName: string,
  sceneOutfits: Record<string, string>,
  trackingId: string | null
) => {
  const [genState, setGenState] = useState<GenerationState>({
    isGenerating: false,
    isPaused: false,
    currentSceneId: null,
    queue: [],
    error: null
  });
  const [isBulkInserting, setIsBulkInserting] = useState(false);
  const [bulkInsertProgress, setBulkInsertProgress] = useState({ current: 0, total: 0 });

  const [lastVersion, setLastVersion] = useState(0);
  const [pollInterval, setPollInterval] = useState(QUEUE_SYNC_INTERVAL);
  const lastActivityRef = useRef(Date.now());

  const addToQueue = async (scene: Scene,
    shots: Shot[],
    outfit: Outfit) => {
    console.log('➕ addToQueue called with outfitId:', outfit.id);
    const profile = profiles.find(p => p.id === activeProfileId);

    if (!profile) {
      return false;
    }
    let referenceImageHash = '';
    if (profile.referenceImage) {
      const { hash } = await storageService.processBase64Image(profile.referenceImage, false);
      referenceImageHash = hash;
    }

    console.log('referenceImageHash', referenceImageHash);
    const created_at = new Date().toISOString();

    const newTasks: QueueItem[] = shots.map(shot => {
      return {
        id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        shotSnapshot: {
          ...shot
        },
        sceneSnapshot: {
          ...scene,
        },
        profileSnapshot: { ...profile, referenceImage: null, referenceImageHash },
        outfitSnapshot: {
          ...outfit
        },
        created_at,
        status: 'pending' as const
      }
    });

    setIsBulkInserting(true);
    setBulkInsertProgress({ current: 0, total: newTasks.length });

    try {
      await persistenceService.bulkEnqueue(newTasks, (current, total) => {
        setBulkInsertProgress({ current, total });
      });

      setGenState(prev => ({ ...prev, queue: [...prev.queue, ...newTasks] }));
      return newTasks.length;
    } catch (err) {
      console.error('Bulk enqueue failed', err);
      return false;
    } finally {
      setIsBulkInserting(false);
    }
  };

  const removeTask = async (taskId: string) => {
    setGenState(prev => ({
      ...prev,
      queue: prev.queue.filter(task => task.id !== taskId)
    }));
    await persistenceService.dequeue(taskId);
    await persistenceService.touchQueueMetadata();
  };

  const togglePause = async () => {
    setGenState(prev => {
      const newPaused = !prev.isPaused;
      persistenceService.setQueuePaused(newPaused); // This is async but we don't need to wait
      console.log(`🔄 Queue ${newPaused ? 'PAUSED' : 'RESUMED'}`);
      return { ...prev, isPaused: newPaused, error: null };
    });
  };

  const clearQueue = async () => {
    setGenState(prev => ({ ...prev, queue: [], error: null, isPaused: false }));
    await persistenceService.clearQueue();
    await persistenceService.touchQueueMetadata();
  };

  // Queue processor
  useEffect(() => {
    // Skip auto-processing if in queue-only mode
    if (persistenceService.isQueueOnlyMode()) {
      console.log('⏸️ Queue-only mode: Auto-processing disabled');
      return;
    }

    const processNext = async () => {
      console.log(`🔍 Queue check: generating=${genState.isGenerating}, queue=${genState.queue.length}, paused=${genState.isPaused}`);

      if (genState.isGenerating || genState.queue.length === 0 || genState.isPaused) {
        if (genState.isPaused && genState.queue.length > 0) {
          console.log('⏸️ Queue is paused, waiting...');
        }
        return;
      }

      console.log('▶️ Starting next task...');
      // Find first pending task
      const nextTaskInfo = genState.queue.find(t => t.status === 'pending');
      if (!nextTaskInfo) {
        console.log('✅ No pending tasks');
        return;
      }

      // Lazy load full task data (snapshots) if not already present
      let nextTask: any = nextTaskInfo;
      if (!nextTask.shotSnapshot || !nextTask.sceneSnapshot) {
        console.log(`📡 Fetching full task data for ${nextTaskInfo.id}...`);
        const fullTask = await persistenceService.getTaskById(nextTaskInfo.id);
        if (!fullTask) {
          console.error(`❌ Could not load full task ${nextTaskInfo.id}`);
          setGenState(prev => ({
            ...prev,
            queue: prev.queue.filter(t => t.id !== nextTaskInfo.id)
          }));
          return;
        }
        nextTask = fullTask;
      }

      // Try to claim task
      const claimed = await persistenceService.claimTask(nextTask.id, WORKER_ID);
      if (!claimed) {
        console.log('⚠️ Task already claimed, retrying...');
        setGenState(prev => ({
          ...prev,
          queue: prev.queue.filter(t => t.id !== nextTask.id)
        }));
        return;
      }

      setGenState(prev => ({
        ...prev,
        isGenerating: true,
        currentSceneId: nextTask.sceneSnapshot.id,
        queue: prev.queue.map(t => t.id === nextTask.id ? { ...t, status: 'processing' as const, worker_id: WORKER_ID } : t)
      }));

      // Use snapshot data
      const targetScene = nextTask.sceneSnapshot;
      const targetProfile = nextTask.profileSnapshot;

      const startTime = new Date().toISOString();
      try {
        const imageUrl = await geminiService.generateImage({
          character: targetProfile,
          scene: targetScene,
          creatorName: userName,
          shot: nextTask.shotSnapshot,
          outfit: nextTask.outfitSnapshot
        });

        const publicUrlObj = await storageService.uploadImage(imageUrl, `generated/${targetScene.id}/${targetProfile.id}`);
        const publicUrl = publicUrlObj.url;

        // Save to generated_images table
        const shotName = `${nextTask.shotSnapshot.role} - ${nextTask.shotSnapshot.shot_type}`;
        console.log('💾 Saving generated image with outfit_id:', nextTask.outfitSnapshot.id);
        await persistenceService.saveGeneratedImage({
          id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
          scene_id: nextTask.sceneSnapshot.id,
          profile_id: nextTask.profileSnapshot.id,
          shot_id: nextTask.shotSnapshot.shot_id,
          shot_name: shotName,
          url: publicUrl,
          created_at: new Date().toISOString(),
          shot_bundle_id: nextTask.shotSnapshot.shot_id || null,
          outfit_id: nextTask.outfitSnapshot.id || null
        });

        if (nextTask.profileSnapshot.id === activeProfileId && !targetProfile.referenceImage) {
          updateActiveProfile({ ...targetProfile, referenceImage: publicUrl });
        }

        // Mark as completed
        await persistenceService.completeTask(nextTask.id);
        const completedAt = new Date().toISOString();
        console.log(`✅ Task completed: ${nextTask.id}`);

        await new Promise(resolve => setTimeout(resolve, GENERATION_DELAY_MS));

        setGenState(prev => ({
          ...prev,
          isGenerating: false,
          currentSceneId: null,
          queue: prev.queue.filter(t => t.id !== nextTask.id)
        }));

        // LOG SUCCESS
        await persistenceService.logUsage({
          tracking_id: trackingId,
          time_created: startTime,
          time_done: completedAt,
          status: 'success',
          scene_id: nextTask.sceneSnapshot.id,
          shot_name: `${nextTask.shotSnapshot.role} - ${nextTask.shotSnapshot.shot_type}`,
          profile_id: nextTask.profileSnapshot.id
        });
      } catch (err: any) {
        const isQuota = err.message.toLowerCase().includes("quota") || err.message.includes("429");
        console.log(`❌ Task failed: ${nextTask.id} - ${err.message}`);

        await persistenceService.failTask(nextTask.id, err.message);

        setGenState(prev => ({
          ...prev,
          isGenerating: false,
          currentSceneId: null,
          isPaused: isQuota,
          error: `Lỗi: ${err.message}`,
          queue: prev.queue.filter(t => t.id !== nextTask.id)
        }));

        // LOG FAILURE
        await persistenceService.logUsage({
          tracking_id: trackingId,
          time_created: startTime, // Should match the request start time
          time_done: new Date().toISOString(),
          status: 'failed',
          scene_id: nextTask.sceneSnapshot.id,
          shot_name: `${nextTask.shotSnapshot.role} - ${nextTask.shotSnapshot.shot_type}`,
          profile_id: nextTask.profileSnapshot.id,
          error_message: err.message
        });
      }
    };

    processNext().then(() => {
      console.log('ok to next process')
    });
  }, [genState.queue, genState.isGenerating, genState.isPaused, scenes, profiles, userName, sceneOutfits, trackingId]);

  // Sync queue from backend with adaptive polling
  useEffect(() => {
    const syncQueue = async () => {
      try {
        const meta = await persistenceService.getQueueMetadata();

        if (meta && meta.version !== lastVersion) {
          console.log(`🔄 Queue changed (v${lastVersion} → v${meta.version}), fetching...`);
          lastActivityRef.current = Date.now();
          setPollInterval(QUEUE_SYNC_INTERVAL); // Reset to 3s on activity

          // Fetch LIGHTWEIGHT info first as requested by user
          const backendQueue = await persistenceService.loadQueueInfo();

          setGenState(prev => ({ ...prev, queue: backendQueue }));
          setLastVersion(meta.version);
        } else {
          // ✅ ADAPTIVE POLLING: Increase interval when idle
          const idleTime = Date.now() - lastActivityRef.current;

          if (idleTime > 60000) { // 1 min idle
            if (pollInterval !== 30000) {
              console.log('⏰ Idle 1min → Poll interval: 30s');
              setPollInterval(30000);
            }
          } else if (idleTime > 30000) { // 30s idle
            if (pollInterval !== 10000) {
              console.log('⏰ Idle 30s → Poll interval: 10s');
              setPollInterval(10000);
            }
          }
        }
      } catch (err) {
        console.error('Sync failed', err);
      }
    };

    const interval = setInterval(syncQueue, pollInterval);
    return () => clearInterval(interval);
  }, [lastVersion, pollInterval]);


  return { genState, setGenState, addToQueue, togglePause, clearQueue, removeTask, isBulkInserting, bulkInsertProgress };
};
