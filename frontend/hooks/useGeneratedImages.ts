import { useState, useEffect } from 'react';
import { persistenceService } from '../services/persistenceService';

export const useGeneratedImages = (activeProfileId: string) => {
  const [imageCounts, setImageCounts] = useState<Record<string, number>>({});
  const [sceneThumbnails, setSceneThumbnails] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const loadImageCounts = async () => {
    console.log('🔄 Refreshing image counts for profile:', activeProfileId);
    if (!activeProfileId) return;
    setLoading(true);
    try {
      // ✅ OPTIMIZED: Use new stats method with backend groupBy
      const { counts, thumbnails } = await persistenceService.loadProfileImageStats(activeProfileId);
      console.log('📊 Loaded stats - Scenes:', Object.keys(counts).length);

      setImageCounts(counts);
      setSceneThumbnails(thumbnails);
    } catch (e) {
      console.error('❌ Failed to load image counts', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImageCounts();
  }, [activeProfileId]);

  return { imageCounts, sceneThumbnails, loading, refreshImageCounts: loadImageCounts };
};
