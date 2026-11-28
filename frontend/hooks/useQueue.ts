import { useState, useEffect, useCallback } from 'react';
import { GenerationState, CharacterProfile, Scene, QueueItem, Outfit, Shot } from '../types';
import { geminiService } from '../services/geminiService';
import { persistenceService } from '../services/persistenceService';
import { storageService } from '../services/storageService';
import { IS_QUEUE_ONLY } from '../services/authService';

const GENERATION_DELAY_MS = 3000;

export const useQueue = (
  scenes: Scene[],
  _setScenes: React.Dispatch<React.SetStateAction<Scene[]>>,
  profiles: CharacterProfile[],
  activeProfileId: string,
  updateActiveProfile: (profile: CharacterProfile) => void,
  userName: string,
  sceneOutfits: Record<string, string>
) => {
  const [genState, setGenState] = useState<GenerationState>({
    isGenerating: false,
    isPaused: false,
    currentSceneId: null,
    queue: [],
    error: null
  });

  const enqueueShots = (
    scene: Scene,
    profile: CharacterProfile,
    shots: Shot[],
    outfit?: Outfit | null
  ): number | false => {
    if (!shots.length) return false;

    const now = Date.now();
    const newTasks: QueueItem[] = shots.map((sh, idx) => ({
      id: `task_${now}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
      sceneId: scene.id,
      profileId: profile.id,
      shot: sh,
      status: 'pending',
      created_at: new Date().toISOString(),
      sceneSnapshot: scene,
      profileSnapshot: profile,
      shotSnapshot: sh,
      outfitSnapshot: outfit || null,
    }));

    setGenState(prev => ({ ...prev, queue: [...prev.queue, ...newTasks] }));
    newTasks.forEach(t => persistenceService.enqueue(t));
    return newTasks.length;
  };

  const addToQueue = (sceneId: string, outfit?: Outfit | null) => {
    const scene = scenes.find(s => s.id === sceneId);
    const profile = profiles.find(p => p.id === activeProfileId);
    if (!scene?.shots?.length || !profile) return false;
    return enqueueShots(scene, profile, scene.shots, outfit);
  };

  const togglePause = () => {
    setGenState(prev => {
      const newPaused = !prev.isPaused;
      persistenceService.setQueuePaused(newPaused);
      return { ...prev, isPaused: newPaused, error: null };
    });
  };

  const clearQueue = async () => {
    setGenState(prev => ({ ...prev, queue: [], error: null, isPaused: false }));
    await persistenceService.clearQueue();
  };

  const refreshQueue = useCallback(async () => {
    const latest = await persistenceService.loadQueue();
    setGenState(prev => ({ ...prev, queue: latest }));
  }, []);

  // In Queue-Only mode (default in v2.0), the server-side `ai-worker` processes the queue.
  // Direct browser generation only runs when VITE_QUEUE_ONLY=false.
  useEffect(() => {
    if (IS_QUEUE_ONLY) return;

    const processNext = async () => {
      if (genState.isGenerating || genState.queue.length === 0 || genState.isPaused) return;

      const nextTask = genState.queue[0];
      const remainingQueue = genState.queue.slice(1);

      await persistenceService.dequeue(nextTask.id);
      setGenState(prev => ({ ...prev, isGenerating: true, currentSceneId: nextTask.sceneId, queue: remainingQueue }));

      const targetScene = nextTask.sceneSnapshot || scenes.find(s => s.id === nextTask.sceneId);
      const targetProfile = nextTask.profileSnapshot || profiles.find(p => p.id === nextTask.profileId);

      if (!targetScene || !targetProfile) {
        setGenState(prev => ({ ...prev, isGenerating: false, currentSceneId: null }));
        return;
      }

      try {
        const outfitImage = sceneOutfits[targetScene.id] || null;
        const imageUrl = await geminiService.generateImage({
          character: targetProfile,
          scene: targetScene,
          creatorName: userName,
          shot: nextTask.shot || nextTask.shotSnapshot,
          outfitImage
        });

        const publicUrl = await storageService.uploadImage(imageUrl, `generated/${targetScene.id}/${targetProfile.id}`);
        const shotObj = nextTask.shot || nextTask.shotSnapshot;
        const shotName = shotObj ? `${shotObj.role} - ${shotObj.shot_type}` : 'Single Shot';

        await persistenceService.saveGeneratedImage({
          id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
          scene_id: targetScene.id,
          profile_id: targetProfile.id,
          shot_id: shotObj?.shot_id || null,
          shot_name: shotName,
          url: publicUrl,
          outfit_id: nextTask.outfitSnapshot?.id || null,
          created_at: new Date().toISOString()
        });

        if (targetProfile.id === activeProfileId && !targetProfile.referenceImage) {
          updateActiveProfile({ ...targetProfile, referenceImage: publicUrl });
        }

        setTimeout(() => setGenState(prev => ({ ...prev, isGenerating: false, currentSceneId: null })), GENERATION_DELAY_MS);
      } catch (err: any) {
        const isQuota = err.message.toLowerCase().includes("quota") || err.message.includes("429");
        setGenState(prev => ({ ...prev, isGenerating: false, currentSceneId: null, isPaused: isQuota, error: `Error: ${err.message}` }));
      }
    };

    processNext();
  }, [genState.queue, genState.isGenerating, genState.isPaused, scenes, profiles, userName, sceneOutfits]);

  return { genState, setGenState, addToQueue, enqueueShots, togglePause, clearQueue, refreshQueue };
};
