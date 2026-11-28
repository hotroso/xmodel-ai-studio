import { useState, useMemo } from 'react';
import { Scene } from '../types';
import { persistenceService } from '../services/persistenceService';

export const useScenes = () => {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [sceneOutfits, setSceneOutfits] = useState<Record<string, string>>({});
  const [searchTerm, setSearchTerm] = useState("");

  const filteredScenes = useMemo(() => {
    if (!searchTerm.trim()) return scenes;
    const lowSearch = searchTerm.toLowerCase();
    return scenes.filter(s =>
      s.name.toLowerCase().includes(lowSearch) ||
      s.action.toLowerCase().includes(lowSearch) ||
      s.setting.toLowerCase().includes(lowSearch)
    );
  }, [scenes, searchTerm]);

  const saveScene = async (scene: Scene) => {
    setScenes(prev => {
      const exists = prev.find(s => s.id === scene.id);
      return exists ? prev.map(s => s.id === scene.id ? scene : s) : [...prev, scene];
    });
    await persistenceService.saveScene(scene);
  };

  const deleteScene = async (id: string) => {
    setScenes(prev => prev.filter(s => s.id !== id));
    await persistenceService.deleteScene(id);
  };

  const cloneScene = (scene: Scene) => {
    const nS = { ...scene, id: `scene_${Date.now()}`, name: `${scene.name} (Clone)`, generated_images: {} };
    setScenes(prev => [...prev, nS]);
    persistenceService.saveScene(nS);
  };

  return {
    scenes,
    setScenes,
    sceneOutfits,
    setSceneOutfits,
    searchTerm,
    setSearchTerm,
    filteredScenes,
    saveScene,
    deleteScene,
    cloneScene
  };
};
