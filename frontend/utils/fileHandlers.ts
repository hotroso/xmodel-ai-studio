import JSZip from 'jszip';
import { CharacterProfile, Scene } from '../types';
import { INITIAL_CHARACTER } from '../constants';
import { persistenceService } from '../services/persistenceService';

export const fileHandlers = {
  importProfile: (file: File, onSuccess: (profile: CharacterProfile) => void, onError: () => void) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        let json = JSON.parse(event.target?.result as string);
        if (json.character) json = json.character;
        else if (json.profile) json = json.profile;

        if (json.name) {
          const newId = json.id || `char_${Date.now()}`;
          const newProfile = { ...INITIAL_CHARACTER, ...json, id: newId };
          onSuccess(newProfile);
        }
      } catch (err) {
        onError();
      }
    };
    reader.readAsText(file);
  },

  exportProfile: (profile: CharacterProfile) => {
    const dataStr = JSON.stringify({ character: profile }, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const link = document.createElement('a');
    link.href = dataUri;
    link.download = `Profile_${profile.name}.json`;
    link.click();
  },

  importScenes: (file: File, onSuccess: (scenes: Scene[]) => void, onError: () => void) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        const scenes = json.scenes || json;
        if (Array.isArray(scenes)) {
          onSuccess(scenes);
        }
      } catch (e) {
        onError();
      }
    };
    reader.readAsText(file);
  },

  exportScenes: async (scenes?: Scene[]) => {
    const scenesToExport = scenes || await persistenceService.loadScenes();
    const dataStr = JSON.stringify(scenesToExport, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const link = document.createElement('a');
    link.href = dataUri;
    link.download = `Scenes_${Date.now()}.json`;
    link.click();
  },

  exportZip: async (profiles: CharacterProfile[], scenes: Scene[]) => {
    const zip = new JSZip();
    const { persistenceService } = await import('../services/persistenceService');

    for (const p of profiles) {
      const pF = zip.folder(p.name);
      if (pF) {
        pF.file(`profile_${p.id}.json`, JSON.stringify(p, null, 2));
        for (const s of scenes) {
          const images = await persistenceService.loadGeneratedImages(s.id, p.id);
          if (images.length > 0) {
            const sF = pF.folder(s.name);
            if (sF) {
              for (let i = 0; i < images.length; i++) {
                const resp = await fetch(images[i].url);
                const blob = await resp.blob();
                const filename = images[i].shot_name ? `${images[i].shot_name}_${i + 1}.png` : `img_${i + 1}.png`;
                sF.file(filename, blob);
              }
            }
          }
        }
      }
    }

    zip.file("scenes_config.json", JSON.stringify(scenes, null, 2));
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = "Studio_Export.zip";
    link.click();
  },

  exportSceneZip: async (scene: Scene, profileId: string) => {
    const zip = new JSZip();
    const { persistenceService } = await import('../services/persistenceService');

    const images = await persistenceService.loadGeneratedImages(scene.id, profileId);

    for (let i = 0; i < images.length; i++) {
      const r = await fetch(images[i].url);
      const b = await r.blob();
      const filename = images[i].shot_name ? `${images[i].shot_name}_${i + 1}.png` : `img_${i + 1}.png`;
      zip.file(filename, b);
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Scene_${scene.name}.zip`;
    link.click();
  }
};
