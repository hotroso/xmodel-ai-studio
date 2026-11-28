import { CharacterProfile, Scene, QueueItem, ShotBundle, Outfit, Category, WorkflowConfig, TrackingLog } from "../types";
import { authService, API_URL } from "./authService";

const apiFetch = async (endpoint: string, options: RequestInit = {}, retries = 3, delay = 500): Promise<any> => {
  const headers: Record<string, string> = {
    ...authService.getAuthHeaders(),
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      authService.notifyUnauthorized();
      throw new Error("Session expired. Please sign in again.");
    }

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
      } catch { /* ignore */ }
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
    } catch {
      return null;
    }
  },

  // --- Scene Outfits ---
  async saveSceneOutfit(sceneId: string, base64: string) {
    try {
      const existing = await apiFetch(`/rest/v1/scene_outfits?id=${encodeURIComponent(sceneId)}`) as any[];
      if (existing && existing.length > 0) {
        return apiFetch(`/rest/v1/scene_outfits?id=${encodeURIComponent(sceneId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ image: base64 })
        });
      }
      return apiFetch(`/rest/v1/scene_outfits`, {
        method: 'POST',
        body: JSON.stringify({ id: sceneId, image: base64 })
      });
    } catch (e) {
      console.error("Failed to save scene outfit", e);
    }
  },

  async loadAllSceneOutfits(): Promise<Record<string, string>> {
    try {
      const data = await apiFetch(`/rest/v1/scene_outfits`);
      const outfits: Record<string, string> = {};
      if (Array.isArray(data)) {
        data.forEach((row: any) => {
          if (row.id && row.image) outfits[row.id] = row.image;
        });
      }
      return outfits;
    } catch {
      return {};
    }
  },

  async deleteSceneOutfit(sceneId: string) {
    try {
      await apiFetch(`/rest/v1/scene_outfits?id=${encodeURIComponent(sceneId)}`, { method: "DELETE" });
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
    const patchRes = await apiFetch(`/rest/v1/profiles?id=${encodeURIComponent(profile.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ data: profile })
    });
    if (patchRes && patchRes.updated > 0) return;
    await apiFetch(`/rest/v1/profiles`, {
      method: "POST",
      body: JSON.stringify({ id: profile.id, data: profile })
    });
  },

  async deleteProfile(profileId: string) {
    await apiFetch(`/rest/v1/profiles?id=${encodeURIComponent(profileId)}`, { method: "DELETE" });
  },

  async loadProfiles(): Promise<CharacterProfile[]> {
    try {
      const data = await apiFetch(`/rest/v1/profiles`);
      if (Array.isArray(data)) {
        const profiles = data.map((row: any) => row.data as CharacterProfile);
        const uniqueProfiles = new Map<string, CharacterProfile>();
        profiles.forEach(p => { if (p && p.id) uniqueProfiles.set(p.id, p); });
        return Array.from(uniqueProfiles.values());
      }
      return [];
    } catch {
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
      }
      return apiFetch(`/rest/v1/identity_images`, {
        method: 'POST',
        body: JSON.stringify({ id: profileId, image: base64 })
      });
    } catch (e) {
      console.error("Failed to save identity image", e);
    }
  },

  async loadIdentityImage(profileId: string): Promise<string | null> {
    try {
      const result = await apiFetch(`/rest/v1/identity_images?id=${encodeURIComponent(profileId)}`) as any[];
      return result && result.length > 0 ? result[0].image : null;
    } catch {
      return null;
    }
  },

  // --- Categories (v2.0) ---
  async loadCategories(): Promise<Category[]> {
    try {
      const data = await apiFetch(`/rest/v1/categories`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async saveCategory(category: Category) {
    const existing = await apiFetch(`/rest/v1/categories?id=${encodeURIComponent(category.id)}`) as any[];
    if (existing && existing.length > 0) {
      await apiFetch(`/rest/v1/categories?id=${encodeURIComponent(category.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(category)
      });
    } else {
      await apiFetch(`/rest/v1/categories`, {
        method: 'POST',
        body: JSON.stringify({ ...category, created_at: category.created_at || new Date().toISOString() })
      });
    }
  },

  async deleteCategory(categoryId: string) {
    await apiFetch(`/rest/v1/categories?id=${encodeURIComponent(categoryId)}`, { method: 'DELETE' });
  },

  // --- Outfits (v2.0) ---
  async loadOutfits(): Promise<Outfit[]> {
    try {
      const data = await apiFetch(`/rest/v1/outfits`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async saveOutfit(outfit: Outfit) {
    const existing = await apiFetch(`/rest/v1/outfits?id=${encodeURIComponent(outfit.id)}`) as any[];
    if (existing && existing.length > 0) {
      await apiFetch(`/rest/v1/outfits?id=${encodeURIComponent(outfit.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(outfit)
      });
    } else {
      await apiFetch(`/rest/v1/outfits`, {
        method: 'POST',
        body: JSON.stringify(outfit)
      });
    }
  },

  async deleteOutfit(outfitId: string) {
    await apiFetch(`/rest/v1/outfits?id=${encodeURIComponent(outfitId)}`, { method: 'DELETE' });
  },

  // --- Workflows (ReactFlow, v2.0) ---
  async loadWorkflows(): Promise<WorkflowConfig[]> {
    try {
      const data = await apiFetch(`/rest/v1/config_workflows`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async saveWorkflow(workflow: WorkflowConfig) {
    const payload = { ...workflow, updated_at: new Date().toISOString() };
    const existing = await apiFetch(`/rest/v1/config_workflows?id=${encodeURIComponent(workflow.id)}`) as any[];
    if (existing && existing.length > 0) {
      await apiFetch(`/rest/v1/config_workflows?id=${encodeURIComponent(workflow.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
    } else {
      await apiFetch(`/rest/v1/config_workflows`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }
  },

  async deleteWorkflow(workflowId: string) {
    await apiFetch(`/rest/v1/config_workflows?id=${encodeURIComponent(workflowId)}`, { method: 'DELETE' });
  },

  // --- Analytics / Tracking (v2.0) ---
  async loadTrackingLogs(limit = 50): Promise<TrackingLog[]> {
    try {
      const data = await apiFetch(`/rest/v1/tracking_user?_sort=_created_at:desc&_limit=${limit}`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async getGeneratedCount(): Promise<number> {
    try {
      const res = await apiFetch(`/rest/v1/generated_images/_count`);
      return res?.count ?? 0;
    } catch {
      return 0;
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
    await apiFetch(`/rest/v1/scenes?id=${encodeURIComponent(sceneId)}`, { method: "DELETE" });
    await this.deleteSceneOutfit(sceneId);
  },

  async loadScenes(): Promise<Scene[] | null> {
    try {
      const data = await apiFetch(`/rest/v1/scenes`);
      if (Array.isArray(data) && data.length > 0) {
        const unique = new Map<string, Scene>();
        (data as Scene[]).forEach(s => unique.set(s.id, s));
        return Array.from(unique.values());
      }
      return null;
    } catch {
      return null;
    }
  },

  async saveShotBundles(bundles: ShotBundle[]) {
    for (const bundle of bundles) {
      await this.saveShotBundle(bundle);
    }
  },

  async loadShotBundles(): Promise<ShotBundle[] | null> {
    try {
      const data = await apiFetch(`/rest/v1/shot_bundles`);
      return Array.isArray(data) && data.length > 0 ? (data as ShotBundle[]) : null;
    } catch {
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
      await apiFetch(`/rest/v1/shot_bundles?id=${encodeURIComponent(bundleId)}`, { method: 'DELETE' });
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
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async loadAllGeneratedImages(): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images?_sort=_created_at:desc&_limit=200`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async deleteGeneratedImage(imageId: string) {
    try {
      await apiFetch(`/rest/v1/generated_images?id=${encodeURIComponent(imageId)}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Failed to delete generated image', e);
    }
  },

  // --- Queue Management ---
  async touchQueueMetadata() {
    try {
      const existing = await apiFetch(`/rest/v1/queue_metadata?id=queue_meta`) as any[];
      const nextVersion = existing && existing.length > 0 ? (Number(existing[0].version) || 0) + 1 : 1;
      const meta = { id: 'queue_meta', version: nextVersion, last_modified: new Date().toISOString() };
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/queue_metadata?id=queue_meta`, {
          method: 'PATCH',
          body: JSON.stringify(meta)
        });
      } else {
        await apiFetch(`/rest/v1/queue_metadata`, {
          method: 'POST',
          body: JSON.stringify(meta)
        });
      }
    } catch {
      // ignore metadata touch errors
    }
  },

  async enqueue(item: QueueItem) {
    try {
      await apiFetch(`/rest/v1/queue`, {
        method: "POST",
        body: JSON.stringify(item)
      });
      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to enqueue item", err);
    }
  },

  async dequeue(itemId: string) {
    if (!itemId) return;
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(itemId)}`, { method: "DELETE" });
      await this.touchQueueMetadata();
    } catch (err) {
      console.error(`Failed to dequeue item ${itemId}`, err);
    }
  },

  async loadQueue(): Promise<QueueItem[]> {
    try {
      const data = await apiFetch(`/rest/v1/queue`);
      return Array.isArray(data) ? (data as QueueItem[]) : [];
    } catch {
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
