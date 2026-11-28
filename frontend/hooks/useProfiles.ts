import { useState, useEffect, useRef } from 'react';
import { CharacterProfile } from '../types';
import { INITIAL_CHARACTER } from '../constants';
import { persistenceService } from '../services/persistenceService';

export const useProfiles = (isLoading: boolean) => {
  const [profiles, setProfiles] = useState<CharacterProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>("");
  const isProfilesLoaded = useRef(false);

  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0] || INITIAL_CHARACTER;

  const updateActiveProfile = (updated: CharacterProfile) => {
    setProfiles(prev => prev.map(p => p.id === activeProfileId ? updated : p));
  };

  const cloneProfile = () => {
    const newP = { ...activeProfile, id: `char_${Date.now()}`, name: `${activeProfile.name} (Copy)` };
    setProfiles(prev => [...prev, newP]);
    setActiveProfileId(newP.id);
  };

  const deleteProfile = async () => {
    if (profiles.length <= 1) return;
    await persistenceService.deleteProfile(activeProfileId);
    const nPs = profiles.filter(p => p.id !== activeProfileId);
    setProfiles(nPs);
    setActiveProfileId(nPs[0].id);
  };

  // Auto-save profiles
  useEffect(() => {
    if (isLoading || !isProfilesLoaded.current) {
      if (!isLoading && profiles.length > 0) isProfilesLoaded.current = true;
      return;
    }
    const handler = setTimeout(() => {
      profiles.forEach(p => persistenceService.saveProfile(p).catch(() => {}));
    }, 2000);
    return () => clearTimeout(handler);
  }, [profiles, isLoading]);

  // Auto-save active profile ID
  useEffect(() => {
    if (isLoading || !activeProfileId) return;
    const handler = setTimeout(() => {
      persistenceService.saveLastActiveProfileId(activeProfileId);
    }, 1000);
    return () => clearTimeout(handler);
  }, [activeProfileId, isLoading]);

  // Load identity image
  useEffect(() => {
    if (!activeProfileId || isLoading) return;
    persistenceService.loadIdentityImage(activeProfileId).then(base64 => {
      if (base64 && activeProfile.referenceImage !== base64) {
        updateActiveProfile({ ...activeProfile, referenceImage: base64 });
      }
    }).catch(() => {});
  }, [activeProfileId, isLoading]);

  return {
    profiles,
    setProfiles,
    activeProfileId,
    setActiveProfileId,
    activeProfile,
    updateActiveProfile,
    cloneProfile,
    deleteProfile
  };
};
