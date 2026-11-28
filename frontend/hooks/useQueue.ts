import { useState, useEffect } from 'react';
import { GenerationState, CharacterProfile, Scene, QueueItem, Shot } from '../types';
import { geminiService } from '../services/geminiService';
import { persistenceService } from '../services/persistenceService';
import { storageService } from '../services/storageService';

const GENERATION_DELAY_MS = 3000;

export const useQueue = (
  scenes: Scene[],
  setScenes: React.Dispatch<React.SetStateAction<Scene[]>>,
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

  const addToQueue = (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene?.shots?.length) return false;
    
    const newTasks = scene.shots.map(sh => ({
      id: `task_${Date.now()}_${Math.random()}`,
      sceneId: scene.id,
      profileId: activeProfileId,
      shot: sh
    }));
    
    setGenState(prev => ({ ...prev, queue: [...prev.queue, ...newTasks] }));
    newTasks.forEach(t => persistenceService.enqueue(t));
    return newTasks.length;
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

  // Queue processor
  useEffect(() => {
    const processNext = async () => {
      if (genState.isGenerating || genState.queue.length === 0 || genState.isPaused) return;

      const nextTask = genState.queue[0];
      const remainingQueue = genState.queue.slice(1);
      
      await persistenceService.dequeue(nextTask.id);
      setGenState(prev => ({ ...prev, isGenerating: true, currentSceneId: nextTask.sceneId, queue: remainingQueue }));

      const targetScene = scenes.find(s => s.id === nextTask.sceneId);
      const targetProfile = profiles.find(p => p.id === nextTask.profileId);
      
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
          shot: nextTask.shot,
          outfitImage
        });
        
        const publicUrl = await storageService.uploadImage(imageUrl, `generated/${targetScene.id}/${targetProfile.id}`);
        
        // Save to generated_images table
        const shotName = nextTask.shot ? `${nextTask.shot.role} - ${nextTask.shot.shot_type}` : 'Single Shot';
        await persistenceService.saveGeneratedImage({
          id: `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          scene_id: nextTask.sceneId,
          profile_id: nextTask.profileId,
          shot_id: nextTask.shot?.shot_id || null,
          shot_name: shotName,
          url: publicUrl,
          created_at: new Date().toISOString()
        });

        if (nextTask.profileId === activeProfileId && !targetProfile.referenceImage) {
          updateActiveProfile({ ...targetProfile, referenceImage: publicUrl });
        }

        setTimeout(() => setGenState(prev => ({ ...prev, isGenerating: false, currentSceneId: null })), GENERATION_DELAY_MS);
      } catch (err: any) {
        const isQuota = err.message.toLowerCase().includes("quota") || err.message.includes("429");
        setGenState(prev => ({ ...prev, isGenerating: false, currentSceneId: null, isPaused: isQuota, error: `Lỗi: ${err.message}` }));
      }
    };

    processNext();
  }, [genState.queue, genState.isGenerating, genState.isPaused, scenes, profiles, userName, sceneOutfits]);

  return { genState, setGenState, addToQueue, togglePause, clearQueue };
};
