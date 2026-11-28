import { useState, useEffect } from 'react';
import { persistenceService } from '../services/persistenceService';

export const useGeneratedImages = (activeProfileId: string) => {
  const [imageCounts, setImageCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  const loadImageCounts = async () => {
    if (!activeProfileId) return;
    setLoading(true);
    try {
      const allImages = await persistenceService.loadAllGeneratedImages();
      const counts: Record<string, number> = {};
      allImages.forEach(img => {
        if (img.profile_id === activeProfileId) {
          counts[img.scene_id] = (counts[img.scene_id] || 0) + 1;
        }
      });
      setImageCounts(counts);
    } catch (e) {
      console.error('Failed to load image counts', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImageCounts();
  }, [activeProfileId]);

  return { imageCounts, loading, refreshImageCounts: loadImageCounts };
};
