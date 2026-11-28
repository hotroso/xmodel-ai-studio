import { startTransition, useEffect, useMemo, useState } from 'react';
import { Category, Scene } from '../types';
import { persistenceService } from '../services/persistenceService';

export const useScenes = () => {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [sceneOutfits, setSceneOutfits] = useState<Record<string, string>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  // Removed auto-load, will be called from App after schema is loaded

  const filteredScenes = useMemo(() => {
    let result = scenes;

    if (selectedCategoryId) {
      result = result.filter(s => s.categoryId === selectedCategoryId);
    }

    if (searchTerm.trim()) {
      const lowSearch = searchTerm.toLowerCase();
      result = result.filter(s =>
        s.name.toLowerCase().includes(lowSearch) ||
        s.action.toLowerCase().includes(lowSearch) ||
        s.setting.toLowerCase().includes(lowSearch)
      );
    }

    // Sort by updated_at (newest first)
    result = result.sort((a, b) => {
      const aTime = a.updated_at || a.created_at || '';
      const bTime = b.updated_at || b.created_at || '';
      return bTime.localeCompare(aTime);
    });

    return result;
  }, [scenes, searchTerm, selectedCategoryId]);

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

  const refreshCategories = async () => {
    const cats = await persistenceService.loadCategories();
    const sorted = cats.sort((a, b) => a.name.localeCompare(b.name));
    setCategories(sorted);
    return sorted;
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
    cloneScene,
    // Category stuff
    categories,
    selectedCategoryId,
    setSelectedCategoryId,
    refreshCategories
  };
};
