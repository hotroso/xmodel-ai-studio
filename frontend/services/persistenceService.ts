
import { CharacterProfile, Scene, QueueItem, ShotBundle } from "../types";
import { storageService } from "./storageService";
import BackendAPI from "./backendAPI";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";
const API_KEY = import.meta.env.VITE_API_KEY || "dev-api-key-change-me";
const SCHEMA = import.meta.env.VITE_SCHEMA || "default";

console.log('🔧 SCHEMA:', SCHEMA);

const api = new BackendAPI(API_URL, API_KEY, SCHEMA);

const apiFetch = async (endpoint: string, options: RequestInit = {}, retries = 3, delay = 500) => {
  const headers = {
    "apikey": API_KEY,
    "Content-Type": "application/json",
    "X-Schema": SCHEMA,
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (response.status === 503 && retries > 0) {
      console.warn(`API 503 (Locked), retrying in ${delay}ms...`);
      await new Promise(r => setTimeout(r, delay));
      return apiFetch(endpoint, options, retries - 1, delay * 2);
    }

    if (!response.ok) {
      let errorMsg = response.statusText;
      try {
        const errBody = await response.json();
        if (errBody && errBody.error) errorMsg = errBody.error;
      } catch (e) { /* ignore */ }
      throw new Error(`API Error ${response.status}: ${errorMsg}`);
    }

    return response.json();
  } catch (err: any) {
    if ((err.message.includes('503') || err.message.includes('Failed to fetch')) && retries > 0) {
      console.warn(`Network/Lock error, retrying in ${delay}ms...`);
      await new Promise(r => setTimeout(r, delay));
      return apiFetch(endpoint, options, retries - 1, delay * 2);
    }
    throw err;
  }
};

export const persistenceService = {
  // --- Generic Helpers ---
  async setSetting(key: string, value: any): Promise<void> {
    const existing = await this.getSetting(key);
    if (existing !== null) {
      await apiFetch(`/rest/v1/app_settings?key=${encodeURIComponent(key)}`, {
        method: "PATCH",
        body: JSON.stringify({ value })
      });
    } else {
      await apiFetch(`/rest/v1/app_settings`, {
        method: "POST",
        body: JSON.stringify({ key, value })
      });
    }
  },

  async getSetting(key: string): Promise<any> {
    try {
      const data = await apiFetch(`/rest/v1/app_settings?key=${encodeURIComponent(key)}`);
      if (Array.isArray(data) && data.length > 0) {
        return data[0].value;
      }
      return null;
    } catch (error) {
      return null;
    }
  },

  // --- Scene Outfits (New Table Logic) ---
  async saveSceneOutfit(sceneId: string, base64: string) {
    try {
      const existing = await apiFetch(`/rest/v1/scene_outfits?id=${encodeURIComponent(sceneId)}`) as any[];
      if (existing && existing.length > 0) {
        return apiFetch(`/rest/v1/scene_outfits?id=${encodeURIComponent(sceneId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ image: base64 })
        });
      } else {
        return apiFetch(`/rest/v1/scene_outfits`, {
          method: 'POST',
          body: JSON.stringify({ id: sceneId, image: base64 })
        });
      }
    } catch (e) {
      console.error("Failed to save scene outfit", e);
    }
  },

  async loadSceneOutfit(sceneId: string): Promise<string | null> {
    try {
      const result = await apiFetch(`/rest/v1/scene_outfits?id=${encodeURIComponent(sceneId)}`) as any[];
      if (result && result.length > 0) {
        return result[0].image;
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async loadAllSceneOutfits(): Promise<Record<string, string>> {
    try {
      const data = await apiFetch(`/rest/v1/scene_outfits`);
      const outfits: Record<string, string> = {};
      if (Array.isArray(data)) {
        data.forEach((row: any) => {
          if (row.id && row.image) {
            outfits[row.id] = row.image;
          }
        });
      }
      return outfits;
    } catch (e) {
      return {};
    }
  },

  async deleteSceneOutfit(sceneId: string) {
    try {
      await apiFetch(`/rest/v1/scene_outfits?id=${encodeURIComponent(sceneId)}`, {
        method: "DELETE"
      });
    } catch (e) {
      console.error("Failed to delete scene outfit", e);
    }
  },

  // --- UI Persistence ---
  async saveLastActiveProfileId(id: string) {
    if (!id) return;
    await this.setSetting("last_active_profile_id", id);
  },

  async loadLastActiveProfileId(): Promise<string | null> {
    return await this.getSetting("last_active_profile_id");
  },

  // --- Profile Management ---
  async saveProfile(profile: CharacterProfile) {
    try {
      const patchRes = await apiFetch(`/rest/v1/profiles?id=${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ data: profile })
      });
      if (patchRes && patchRes.updated > 0) return;
      await apiFetch(`/rest/v1/profiles`, {
        method: "POST",
        body: JSON.stringify({ id: profile.id, data: profile })
      });
    } catch (err) {
      throw err;
    }
  },

  async deleteProfile(profileId: string) {
    await apiFetch(`/rest/v1/profiles?id=${encodeURIComponent(profileId)}`, {
      method: "DELETE"
    });
  },

  async loadProfiles(): Promise<CharacterProfile[]> {
    try {
      const data = await apiFetch(`/rest/v1/profiles`);
      if (Array.isArray(data)) {
        const profiles = data.map((row: any) => row.data as CharacterProfile);
        const uniqueProfiles = new Map<string, CharacterProfile>();
        profiles.forEach(p => {
          if (p && p.id) uniqueProfiles.set(p.id, p);
        });
        return Array.from(uniqueProfiles.values());
      }
      return [];
    } catch (error) {
      return [];
    }
  },

  async saveIdentityImage(profileId: string, base64: string) {
    try {
      const existing = await apiFetch(`/rest/v1/identity_images?id=${encodeURIComponent(profileId)}`) as any[];
      if (existing && existing.length > 0) {
        return apiFetch(`/rest/v1/identity_images?id=${encodeURIComponent(profileId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ image: base64 })
        });
      } else {
        return apiFetch(`/rest/v1/identity_images`, {
          method: 'POST',
          body: JSON.stringify({ id: profileId, image: base64 })
        });
      }
    } catch (e) {
      console.error("Failed to save identity image", e);
    }
  },

  async loadIdentityImage(profileId: string): Promise<string | null> {
    try {
      const result = await apiFetch(`/rest/v1/identity_images?id=${encodeURIComponent(profileId)}`) as any[];
      if (result && result.length > 0) {
        return result[0].image;
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  // --- Scene Management ---
  async saveScene(scene: Scene) {
    try {
      const patchRes = await apiFetch(`/rest/v1/scenes?id=${encodeURIComponent(scene.id)}`, {
        method: "PATCH",
        body: JSON.stringify(scene)
      });
      if (patchRes && (patchRes.updated > 0 || patchRes.success)) return;
      const payload = { ...scene };
      if (!payload.id) payload.id = `scene_${Date.now()}`;
      await apiFetch(`/rest/v1/scenes`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
    } catch (err) {
      console.error(`Failed to save scene ${scene.id}`, err);
    }
  },

  async deleteScene(sceneId: string) {
    await apiFetch(`/rest/v1/scenes?id=${encodeURIComponent(sceneId)}`, {
      method: "DELETE"
    });
    // Also cleanup outfit
    await this.deleteSceneOutfit(sceneId);
  },

  async loadScenes(): Promise<Scene[] | null> {
    try {
      const data = await apiFetch(`/rest/v1/scenes`);
      if (Array.isArray(data) && data.length > 0) {
        const scenes = data as Scene[];
        const unique = new Map<string, Scene>();
        scenes.forEach(s => unique.set(s.id, s));
        return Array.from(unique.values());
      }
      return null;
    } catch (err) {
      return null;
    }
  },

  async saveShotBundles(bundles: ShotBundle[]) {
    // Save each bundle individually
    for (const bundle of bundles) {
      try {
        const existing = await apiFetch(`/rest/v1/shot_bundles?id=${encodeURIComponent(bundle.id)}`) as any[];
        if (existing && existing.length > 0) {
          await apiFetch(`/rest/v1/shot_bundles?id=${encodeURIComponent(bundle.id)}`, {
            method: 'PATCH',
            body: JSON.stringify(bundle)
          });
        } else {
          await apiFetch(`/rest/v1/shot_bundles`, {
            method: 'POST',
            body: JSON.stringify(bundle)
          });
        }
      } catch (e) {
        console.error(`Failed to save shot bundle ${bundle.id}`, e);
      }
    }
  },

  async loadShotBundles(): Promise<ShotBundle[] | null> {
    try {
      const data = await apiFetch(`/rest/v1/shot_bundles`);
      if (Array.isArray(data) && data.length > 0) {
        return data as ShotBundle[];
      }
      return null;
    } catch (err) {
      return null;
    }
  },

  async saveShotBundle(bundle: ShotBundle) {
    try {
      const existing = await apiFetch(`/rest/v1/shot_bundles?id=${encodeURIComponent(bundle.id)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/shot_bundles?id=${encodeURIComponent(bundle.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(bundle)
        });
      } else {
        await apiFetch(`/rest/v1/shot_bundles`, {
          method: 'POST',
          body: JSON.stringify(bundle)
        });
      }
    } catch (e) {
      console.error(`Failed to save shot bundle ${bundle.id}`, e);
    }
  },

  async deleteShotBundle(bundleId: string) {
    try {
      await apiFetch(`/rest/v1/shot_bundles?id=${encodeURIComponent(bundleId)}`, {
        method: 'DELETE'
      });
    } catch (e) {
      console.error(`Failed to delete shot bundle ${bundleId}`, e);
    }
  },

  // --- Generated Images Management ---
  async saveGeneratedImage(image: any) {
    try {
      await apiFetch(`/rest/v1/generated_images`, {
        method: 'POST',
        body: JSON.stringify(image)
      });
    } catch (e) {
      console.error('Failed to save generated image', e);
    }
  },

  async loadGeneratedImages(sceneId: string, profileId: string): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images?scene_id=${encodeURIComponent(sceneId)}&profile_id=${encodeURIComponent(profileId)}`);
      if (Array.isArray(data)) return data;
      return [];
    } catch (e) {
      return [];
    }
  },

  async loadAllGeneratedImages(): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images`);
      if (Array.isArray(data)) return data;
      return [];
    } catch (e) {
      return [];
    }
  },

  async deleteGeneratedImage(imageId: string) {
    try {
      await apiFetch(`/rest/v1/generated_images?id=${encodeURIComponent(imageId)}`, {
        method: 'DELETE'
      });
    } catch (e) {
      console.error('Failed to delete generated image', e);
    }
  },

  // --- Queue Management ---
  async enqueue(item: QueueItem) {
    try {
      await apiFetch(`/rest/v1/queue`, {
        method: "POST",
        body: JSON.stringify(item)
      });
    } catch (err) {
      console.error("Failed to enqueue item", err);
    }
  },

  async dequeue(itemId: string) {
    if (!itemId) return;
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(itemId)}`, {
        method: "DELETE"
      });
    } catch (err) {
      console.error(`Failed to dequeue item ${itemId}`, err);
    }
  },

  async loadQueue(): Promise<QueueItem[]> {
    try {
      const data = await apiFetch(`/rest/v1/queue`);
      if (Array.isArray(data)) return data as QueueItem[];
      return [];
    } catch (error) {
      return [];
    }
  },

  async setQueuePaused(isPaused: boolean) {
    await this.setSetting("queue_paused_state", isPaused);
  },

  async loadQueuePaused(): Promise<boolean> {
    const val = await this.getSetting("queue_paused_state");
    return val === true;
  },

  async clearQueue() {
    try {
      const currentQueue = await this.loadQueue();
      for (const item of currentQueue) {
        await this.dequeue(item.id);
      }
    } catch (err) {
      console.error("Error clearing queue", err);
    }
  },

  async loadQueueState(): Promise<{ queue: QueueItem[], isPaused: boolean } | null> {
    const queue = await this.loadQueue();
    const isPaused = await this.loadQueuePaused();
    return { queue, isPaused };
  }
};
