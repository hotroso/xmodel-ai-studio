
import { CharacterProfile, Scene, QueueItem, ShotBundle, Outfit, Category } from "../types";
import BackendAPI from "./backendAPI";
import { cacheService } from "./cacheService";
import { indexedDBService } from "./indexedDBService";

import { API_URL, API_KEY, SCHEMA } from "../config";
import { authService, IS_QUEUE_ONLY } from "./authService";

let CURRENT_SCHEMA = SCHEMA;

console.log('🌐 API Domain:', API_URL);
console.log('🎯 Current Hostname:', window.location.hostname);
console.log('⚙️ Queue Only Mode:', IS_QUEUE_ONLY);

const getSchema = () => CURRENT_SCHEMA;
const setSchema = (schema: string) => {
  CURRENT_SCHEMA = schema;
  console.log('🔧 SCHEMA:', CURRENT_SCHEMA);
};

const api = new BackendAPI(API_URL, API_KEY, CURRENT_SCHEMA);

// ✅ Request deduplication
const pendingRequests = new Map<string, Promise<any>>();

const apiFetch = async (endpoint: string, options: RequestInit = {}, retries = 3, delay = 500, cache = false): Promise<any> => {
  const key = `${endpoint}:${options.method || 'GET'}`;

  // Reuse in-flight request for GET
  if (!options.method || options.method === 'GET') {
    if (pendingRequests.has(key)) {
      console.log('🔄 Reusing in-flight request:', endpoint);
      return pendingRequests.get(key);
    }

    // Check IndexedDB cache if requested
    if (cache) {
      const cachedData = await indexedDBService.get(key);
      if (cachedData) {
        console.log('📦 IndexedDB Cache HIT:', endpoint);
        return cachedData;
      }
    }
  }

  const currentSchema = getSchema();
  const headers: Record<string, string> = {
    ...authService.getAuthHeaders(),
    "Content-Type": "application/json",
    "X-Schema": currentSchema,
    ...(options.headers as Record<string, string> | undefined),
  };

  const promise: Promise<any> = (async (): Promise<any> => {
    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
      });

      if (response.status === 401) {
        authService.notifyUnauthorized();
        throw new Error("Unauthorized");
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
        } catch (e) { /* ignore */ }
        throw new Error(`API Error ${response.status}: ${errorMsg}`);
      }

      const result = await response.json();

      // Store in IndexedDB cache if requested
      if (cache && (!options.method || options.method === 'GET')) {
        console.log('📥 IndexedDB Cache SET:', endpoint);
        await indexedDBService.set(key, result);
      }

      return result;
    } catch (err: any) {
      if ((err.message.includes('503') || err.message.includes('Failed to fetch')) && retries > 0) {
        console.warn(`Network/Lock error, retrying in ${delay}ms...`);
        await new Promise(r => setTimeout(r, delay));
        return apiFetch(endpoint, options, retries - 1, delay * 2);
      }
      throw err;
    } finally {
      pendingRequests.delete(key);
    }
  })();

  if (!options.method || options.method === 'GET') {
    pendingRequests.set(key, promise);
  }

  return promise;
};

export const persistenceService = {
  // Expose queue-only mode
  isQueueOnlyMode: () => IS_QUEUE_ONLY,

  // --- Schema Management ---
  async loadCurrentSchema(): Promise<string> {
    const cached = cacheService.get<string>('current_schema');
    if (cached) return cached;

    try {
      const data = await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
        headers: { ...authService.getAuthHeaders(), "X-Schema": "default" }
      }).then(r => r.json());
      if (Array.isArray(data) && data.length > 0 && data[0].current_schema) {
        const schema = data[0].current_schema;
        setSchema(schema);
        cacheService.set('current_schema', schema, 60 * 60 * 1000);
        return schema;
      }
      setSchema(SCHEMA);
      cacheService.set('current_schema', SCHEMA, 60 * 60 * 1000);
      return SCHEMA;
    } catch (e) {
      console.error('❌ Error loading schema:', e);
      setSchema(SCHEMA);
      return SCHEMA;
    }
  },

  async saveCurrentSchema(schema: string) {
    try {
      setSchema(schema);
      cacheService.invalidate('current_schema');
      const existing = await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
        headers: { ...authService.getAuthHeaders(), "X-Schema": "default" }
      }).then(r => r.json());

      if (Array.isArray(existing) && existing.length > 0) {
        await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
          method: 'PATCH',
          headers: { ...authService.getAuthHeaders(), "Content-Type": "application/json", "X-Schema": "default" },
          body: JSON.stringify({ current_schema: schema })
        });
      } else {
        const body = { id: 'site_config_id', current_schema: schema, available_schemas: 'default,dev' };
        await fetch(`${API_URL}/rest/v1/site_config`, {
          method: 'POST',
          headers: { ...authService.getAuthHeaders(), "Content-Type": "application/json", "X-Schema": "default" },
          body: JSON.stringify(body)
        });
      }
    } catch (e) {
      console.error('❌ Failed to save current schema', e);
    }
  },

  async listSchemas(): Promise<string[]> {
    const cached = cacheService.get<string[]>('schemas_list');
    if (cached) return cached;

    try {
      const response = await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
        headers: { ...authService.getAuthHeaders(), "X-Schema": "default" }
      });
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0 && data[0].available_schemas) {
        const schemas = data[0].available_schemas.split(',');
        cacheService.set('schemas_list', schemas, 60 * 60 * 1000);
        return schemas;
      }
      const defaultSchemas = ['default', 'dev'];
      cacheService.set('schemas_list', defaultSchemas, 60 * 60 * 1000);
      return defaultSchemas;
    } catch (e) {
      console.error('❌ Error loading schemas:', e);
      return ['default', 'dev'];
    }
  },

  async createSchema(name: string) {
    try {
      const schemas = await this.listSchemas();
      if (!schemas.includes(name)) {
        schemas.push(name);
        await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
          method: 'PATCH',
          headers: { ...authService.getAuthHeaders(), "Content-Type": "application/json", "X-Schema": "default" },
          body: JSON.stringify({ available_schemas: schemas.join(',') })
        });
      }

      await fetch(`${API_URL}/rest/v1/profiles`, {
        method: 'POST',
        headers: { ...authService.getAuthHeaders(), "Content-Type": "application/json", "X-Schema": name },
        body: JSON.stringify({ id: 'init', data: {} })
      });
    } catch (e) {
      console.error('Failed to create schema', e);
    }
  },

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
    // ✅ Invalidate cache for this setting
    cacheService.invalidate(`setting_${key}`);
  },

  async getSetting(key: string): Promise<any> {
    // ✅ Cache settings (5 min TTL)
    const cacheKey = `setting_${key}`;
    const cached = cacheService.get<any>(cacheKey);
    if (cached !== null) return cached;

    try {
      const data = await apiFetch(`/rest/v1/app_settings?key=${encodeURIComponent(key)}`);
      if (Array.isArray(data) && data.length > 0) {
        const value = data[0].value;
        cacheService.set(cacheKey, value, 5 * 60 * 1000);
        return value;
      }
      return null;
    } catch (error) {
      return null;
    }
  },

  // --- Centralized Outfits (New) ---
  async saveOutfit(outfit: Outfit) {
    try {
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
    } catch (e) {
      console.error("Failed to save outfit", e);
    }
  },

  async deleteOutfit(outfitId: string) {
    try {
      await apiFetch(`/rest/v1/outfits?id=${encodeURIComponent(outfitId)}`, {
        method: 'DELETE'
      });
    } catch (e) {
      console.error("Failed to delete outfit", e);
    }
  },

  async loadOutfits(): Promise<Outfit[]> {
    try {
      const data = await apiFetch(`/rest/v1/outfits`);
      if (Array.isArray(data)) {
        return data as Outfit[];
      }
      return [];
    } catch (e) {
      return [];
    }
  },

  // --- Category Management ---
  async bulkSaveCategories(categories: Category[]) {
    try {
      await apiFetch(`/rest/v1/bulk/categories/insert`, {
        method: 'POST',
        body: JSON.stringify({ items: categories })
      });
    } catch (e) {
      console.error('Failed to bulk save categories', e);
    }
  },

  async saveCategory(category: Category) {
    try {
      const existing = await apiFetch(`/rest/v1/categories?id=${encodeURIComponent(category.id)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/categories?id=${encodeURIComponent(category.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(category)
        });
      } else {
        await apiFetch(`/rest/v1/categories`, {
          method: 'POST',
          body: JSON.stringify(category)
        });
      }
      // Invalidate cache
      cacheService.invalidate('categories');
    } catch (e) {
      console.error("Failed to save category", e);
    }
  },

  async deleteCategory(id: string) {
    try {
      await apiFetch(`/rest/v1/categories?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      // Invalidate cache
      cacheService.invalidate('categories');
    } catch (e) {
      console.error("Failed to delete category", e);
    }
  },

  async loadCategories(): Promise<Category[]> {
    // ✅ Cache static data (5 min TTL)
    const cached = cacheService.get<Category[]>('categories');
    if (cached) return cached;

    try {
      const data = await apiFetch(`/rest/v1/categories`);
      const categories = Array.isArray(data) ? data as Category[] : [];
      cacheService.set('categories', categories, 5 * 60 * 1000);
      return categories;
    } catch (e) {
      return [];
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
  async getProfilesCount(): Promise<number> {
    try {
      const data = await apiFetch(`/rest/v1/profiles/_count`);
      return typeof data === 'number' ? data : (data.count || 0);
    } catch (e) {
      console.error('👤 getProfilesCount: Error', e);
      return -1; // Indicate error
    }
  },

  async saveProfile(profile: CharacterProfile) {
    try {
      const patchRes = await apiFetch(`/rest/v1/profiles?id=${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ data: profile })
      });
      if (patchRes && patchRes.updated > 0) {
        cacheService.invalidate('profiles');
        return;
      }
      await apiFetch(`/rest/v1/profiles`, {
        method: "POST",
        body: JSON.stringify({ id: profile.id, data: profile })
      });
      cacheService.invalidate('profiles');
      // Force reload next time to update IDB cache
      await indexedDBService.delete('profiles_last_count');
    } catch (err) {
      throw err;
    }
  },

  async deleteProfile(profileId: string) {
    await apiFetch(`/rest/v1/profiles?id=${encodeURIComponent(profileId)}`, {
      method: "DELETE"
    });
    cacheService.invalidate('profiles');
    // Force reload next time to update IDB cache
    await indexedDBService.delete('profiles_last_count');
  },

  async loadProfiles(): Promise<CharacterProfile[]> {
    console.log('👤 loadProfiles: Starting...');

    // 1. Check memory cache first (fastest)
    const memCached = cacheService.get<CharacterProfile[]>('profiles');
    if (memCached) {
      console.log('👤 loadProfiles: Returned from MEMORY cache');
      return memCached;
    }

    try {
      // 2. Get current count from API
      console.log('👤 loadProfiles: Checking count...');
      const currentCount = await this.getProfilesCount();

      // 3. Check IndexedDB for cached count and data
      const cachedCount = await indexedDBService.get<number>('profiles_last_count');
      const cachedData = await indexedDBService.get<CharacterProfile[]>('profiles_full_data');

      // 4. Compare and decide
      if (currentCount !== -1 && currentCount === cachedCount && cachedData) {
        console.log(`� Profile Cache HIT (count: ${currentCount})`);
        cacheService.set('profiles', cachedData, 5 * 60 * 1000);
        return cachedData;
      }

      console.log(`📥 Profile Cache MISS/UPDATE (API: ${currentCount}, Cache: ${cachedCount})`);

      // 5. Fetch full data if needed
      const data = await apiFetch(`/rest/v1/profiles`);
      if (Array.isArray(data)) {
        const profiles = data.map((row: any) => row.data as CharacterProfile);
        const uniqueProfiles = new Map<string, CharacterProfile>();
        profiles.forEach(p => {
          if (p && p.id) uniqueProfiles.set(p.id, p);
        });
        const result = Array.from(uniqueProfiles.values());

        // 6. Update both caches
        await indexedDBService.set('profiles_full_data', result);
        await indexedDBService.set('profiles_last_count', result.length); // Use result length to be sure
        cacheService.set('profiles', result, 5 * 60 * 1000);

        console.log('👤 loadProfiles: Data fetched and cached');
        return result;
      }
      return [];
    } catch (error) {
      console.error('👤 loadProfiles: Error', error);
      // Fallback to indexedDB data if it exists, even if count mismatch
      const fallback = await indexedDBService.get<CharacterProfile[]>('profiles_full_data');
      return fallback || [];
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
  async getScenesCount(): Promise<number> {
    try {
      const data = await apiFetch(`/rest/v1/scenes/_count`);
      return typeof data === 'number' ? data : (data.count || 0);
    } catch (e) {
      console.error('🎬 getScenesCount: Error', e);
      return -1; // Indicate error
    }
  },

  async bulkSaveScenes(scenes: Scene[]) {
    try {
      await apiFetch(`/rest/v1/bulk/scenes/insert`, {
        method: 'POST',
        body: JSON.stringify({ items: scenes })
      });
      cacheService.invalidate('scenes');
      await indexedDBService.delete('scenes_last_count');
    } catch (e) {
      console.error('Failed to bulk save scenes', e);
    }
  },

  async saveScene(scene: Scene) {
    try {
      const patchRes = await apiFetch(`/rest/v1/scenes?id=${encodeURIComponent(scene.id)}`, {
        method: "PATCH",
        body: JSON.stringify(scene)
      });
      if (patchRes && (patchRes.updated > 0 || patchRes.success)) {
        cacheService.invalidate('scenes');
        return;
      }
      const payload = { ...scene };
      if (!payload.id) payload.id = `scene_${Date.now()}`;
      await apiFetch(`/rest/v1/scenes`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      cacheService.invalidate('scenes');
      await indexedDBService.delete('scenes_last_count');
    } catch (err) {
      console.error(`Failed to save scene ${scene.id}`, err);
    }
  },

  async deleteScene(sceneId: string) {
    await apiFetch(`/rest/v1/scenes?id=${encodeURIComponent(sceneId)}`, {
      method: "DELETE"
    });
    cacheService.invalidate('scenes');
    await indexedDBService.delete('scenes_last_count');
    // Also cleanup outfit
  },

  async loadScenes(): Promise<Scene[] | null> {
    console.log('🎬 loadScenes: Starting...');

    // 1. Check memory cache first
    const memCached = cacheService.get<Scene[]>('scenes');
    if (memCached) {
      console.log('🎬 loadScenes: Returned from MEMORY cache');
      return memCached;
    }

    try {
      // 2. Get current count from API
      console.log('🎬 loadScenes: Checking count...');
      const currentCount = await this.getScenesCount();

      // 3. Check IndexedDB for cached count and data
      const cachedCount = await indexedDBService.get<number>('scenes_last_count');
      const cachedData = await indexedDBService.get<Scene[]>('scenes_full_data');

      // 4. Compare and decide
      if (currentCount !== -1 && currentCount === cachedCount && cachedData) {
        console.log(`📦 Scene Cache HIT (count: ${currentCount})`);
        cacheService.set('scenes', cachedData, 5 * 60 * 1000);
        return cachedData;
      }

      console.log(`📥 Scene Cache MISS/UPDATE (API: ${currentCount}, Cache: ${cachedCount})`);

      // 5. Fetch full data if needed
      const data = await apiFetch(`/rest/v1/scenes`);
      if (Array.isArray(data)) {
        const scenesList = data as Scene[];
        const unique = new Map<string, Scene>();
        scenesList.forEach(s => {
          if (s && s.id) unique.set(s.id, s);
        });
        const result = Array.from(unique.values());

        // 6. Update both caches
        await indexedDBService.set('scenes_full_data', result);
        await indexedDBService.set('scenes_last_count', result.length);
        cacheService.set('scenes', result, 5 * 60 * 1000);

        console.log('🎬 loadScenes: Data fetched and cached');
        return result;
      }
      return null;
    } catch (err) {
      console.error('🎬 loadScenes: Error', err);
      // Fallback to indexedDB data if it exists
      const fallback = await indexedDBService.get<Scene[]>('scenes_full_data');
      return fallback || null;
    }
  },

  async bulkSaveShotBundles(bundles: ShotBundle[]) {
    try {
      await apiFetch(`/rest/v1/bulk/shot_bundles/insert`, {
        method: 'POST',
        body: JSON.stringify({ items: bundles })
      });
    } catch (e) {
      console.error('Failed to bulk save shot bundles', e);
    }
  },

  async saveShotBundles(bundles: ShotBundle[]) {
    await this.bulkSaveShotBundles(bundles);
  },

  async loadShotBundles(): Promise<ShotBundle[] | null> {
    // ✅ Cache shot bundles (5 min TTL)
    const cached = cacheService.get<ShotBundle[]>('shot_bundles');
    if (cached) return cached;

    try {
      const data = await apiFetch(`/rest/v1/shot_bundles`);
      if (Array.isArray(data) && data.length > 0) {
        const bundles = data as ShotBundle[];
        cacheService.set('shot_bundles', bundles, 5 * 60 * 1000);
        return bundles;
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
      cacheService.invalidate('shot_bundles');
    } catch (e) {
      console.error(`Failed to save shot bundle ${bundle.id}`, e);
    }
  },

  async deleteShotBundle(bundleId: string) {
    try {
      await apiFetch(`/rest/v1/shot_bundles?id=${encodeURIComponent(bundleId)}`, {
        method: 'DELETE'
      });
      cacheService.invalidate('shot_bundles');
    } catch (e) {
      console.error(`Failed to delete shot bundle ${bundleId}`, e);
    }
  },

  // --- Shot Management ---
  async loadShots(page: number = 1, limit: number = 20, search: string = ''): Promise<any[]> {
    try {
      const offset = (page - 1) * limit;
      let query = `/rest/v1/shots?_limit=${limit}&_offset=${offset}`;
      if (search) {
        query += `&shot_name=ilike.*${encodeURIComponent(search)}*`;
      }
      const data = await apiFetch(query);
      if (Array.isArray(data)) return data;
      return [];
    } catch (e) {
      console.error("Failed to load shots", e);
      return [];
    }
  },

  async getShotsCount(search: string = ''): Promise<number> {
    try {
      let query = `/rest/v1/shots/_count`;
      if (search) {
        query += `?shot_name=ilike.*${encodeURIComponent(search)}*`;
      }
      const data = await apiFetch(query);
      return typeof data === 'number' ? data : (data.count || 0);
    } catch (e) {
      console.error("Failed to get shots count", e);
      return 0;
    }
  },

  async saveShot(shot: any) {
    try {
      const existing = await apiFetch(`/rest/v1/shots?shot_id=${encodeURIComponent(shot.shot_id)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/shots?shot_id=${encodeURIComponent(shot.shot_id)}`, {
          method: 'PATCH',
          body: JSON.stringify(shot)
        });
      } else {
        await apiFetch(`/rest/v1/shots`, {
          method: 'POST',
          body: JSON.stringify(shot)
        });
      }
      cacheService.invalidate('shots');
    } catch (e) {
      console.error(`Failed to save shot ${shot.shot_id}`, e);
    }
  },

  async deleteShot(shotId: string) {
    try {
      await apiFetch(`/rest/v1/shots?shot_id=${encodeURIComponent(shotId)}`, {
        method: 'DELETE'
      });
      cacheService.invalidate('shots');
    } catch (e) {
      console.error(`Failed to delete shot ${shotId}`, e);
    }
  },


  // --- Thumbnail Management ---
  async upsertSceneThumbnail(sceneId: string, url: string) {
    try {
      const existing = await apiFetch(`/rest/v1/scenes_thumbnails?scene_id=${encodeURIComponent(sceneId)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/scenes_thumbnails?scene_id=${encodeURIComponent(sceneId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ url, updated_at: new Date().toISOString() })
        });
      } else {
        await apiFetch(`/rest/v1/scenes_thumbnails`, {
          method: 'POST',
          body: JSON.stringify({ scene_id: sceneId, url, created_at: new Date().toISOString() })
        });
      }
    } catch (e) {
      console.error("Failed to upsert scene thumbnail", e);
    }
  },

  async upsertOutfitThumbnail(outfitId: string, url: string) {
    try {
      const existing = await apiFetch(`/rest/v1/outfits_thumbnails?outfit_id=${encodeURIComponent(outfitId)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/outfits_thumbnails?outfit_id=${encodeURIComponent(outfitId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ url, updated_at: new Date().toISOString() })
        });
      } else {
        await apiFetch(`/rest/v1/outfits_thumbnails`, {
          method: 'POST',
          body: JSON.stringify({ outfit_id: outfitId, url, created_at: new Date().toISOString() })
        });
      }
    } catch (e) {
      console.error("Failed to upsert outfit thumbnail", e);
    }
  },

  // --- Generated Images Management ---
  async saveGeneratedImage(image: any) {
    try {
      await apiFetch(`/rest/v1/generated_images`, {
        method: 'POST',
        body: JSON.stringify(image)
      });
      // ✅ Invalidate related caches
      if (image.profile_id) {
        cacheService.invalidate(`image_stats_${image.profile_id}`);
        if (image.scene_id) {
          cacheService.invalidate(`scene_images_${image.scene_id}_${image.profile_id}`);
        }
      }
    } catch (e) {
      console.error('Failed to save generated image', e);
    }
  },

  async loadGeneratedImages(sceneId: string, profileId: string): Promise<any[]> {
    // ✅ Cache scene images (1 min TTL)
    const cacheKey = `scene_images_${sceneId}_${profileId}`;
    const cached = cacheService.get<any[]>(cacheKey);
    if (cached) return cached;

    try {
      const data = await apiFetch(`/rest/v1/generated_images?scene_id=${encodeURIComponent(sceneId)}&profile_id=${encodeURIComponent(profileId)}`);
      if (Array.isArray(data)) {
        const sorted = data.sort((a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        cacheService.set(cacheKey, sorted, 1 * 60 * 1000); // 1 min cache
        return sorted;
      }
      return [];
    } catch (e) {
      return [];
    }
  },

  async loadProfileGeneratedImages(profileId: string, limit: number = 20, offset: number = 0, sort: string = 'created_at:desc'): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images?profile_id=${encodeURIComponent(profileId)}&_limit=${limit}&_offset=${offset}&_sort=${sort}`);
      if (Array.isArray(data)) {
        return data.sort((a: any, b: any) =>
          new Date(b.createdAt || b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      return [];
    } catch (e) {
      return [];
    }
  },

  // ✅ NEW: Optimized method with caching and smart loading
  async loadProfileImageStats(profileId: string): Promise<{ counts: Record<string, number>, thumbnails: Record<string, string> }> {
    // ✅ Cache with 2 min TTL (refresh frequently for new images)
    const cacheKey = `image_stats_${profileId}`;
    const cached = cacheService.get<{ counts: Record<string, number>, thumbnails: Record<string, string> }>(cacheKey);
    if (cached) return cached;

    try {
      console.log('📊 Loading image stats for profile:', profileId);

      // Load all images with limit (only selecting scene_id for counting, no sort needed anymore)
      const allImages = await apiFetch(`/rest/v1/generated_images?select=scene_id&profile_id=${encodeURIComponent(profileId)}&_limit=500`);

      const counts: Record<string, number> = {};
      const thumbnails: Record<string, string> = {};

      if (Array.isArray(allImages)) {
        // Process in single pass - count
        allImages.forEach((img: any) => {
          // Count
          counts[img.scene_id] = (counts[img.scene_id] || 0) + 1;
        });

        console.log('✅ Loaded stats - Total images:', allImages.length, 'Scenes:', Object.keys(counts).length);
      }

      // Load scenes thumbnails from the new scenes_thumbnails table
      try {
        const scenesData = await apiFetch(`/rest/v1/scenes_thumbnails`);
        if (Array.isArray(scenesData)) {
          for (const item of scenesData) {
            if (item.scene_id && (item.imgBB || item.url)) {
              thumbnails[item.scene_id] = item.imgBB || item.url;
            }
          }
        }
      } catch (e) {
        console.error("Failed to fetch scenes_thumbnails", e);
      }

      const result = { counts, thumbnails };
      cacheService.set(cacheKey, result, 2 * 60 * 1000); // 2 min cache
      return result;
    } catch (e) {
      console.error('Failed to load image stats', e);
      return { counts: {}, thumbnails: {} };
    }
  },

  async loadProfileGeneratedImagesPaginated(profileId: string, page: number = 1, limit: number = 20, sort: string = 'created_at:desc'): Promise<{ data: any[], total: number }> {
    try {
      // Calculate offset
      const offset = (page - 1) * limit;
      // them cai nay vao sau khi fix duoc sort &_sort=${sort}
      const currentSchema = getSchema();
      const response = await fetch(`${API_URL}/rest/v1/generated_images?profile_id=${encodeURIComponent(profileId)}&_limit=${limit}&_offset=${offset}&_sort=${sort}`, {
        headers: {
          ...authService.getAuthHeaders(),
          "X-Schema": currentSchema
        }
      });

      if (!response.ok) {
        throw new Error(`API Error ${response.status}`);
      }

      // X-Total-Count header might come from the API (standard in many REST APIs)
      const totalCountHeader = response.headers.get('X-Total-Count');
      /* 
         If standard API doesn't return count, we might need a separate count query or rely on client to stop when data < limit.
         For now assume we might get a header or just return what we have. 
         If NO header, we can try to fetch a count or just rely on infinite scroll stopping when length < limit
      */
      let total = totalCountHeader ? parseInt(totalCountHeader, 10) : 0;

      const data = await response.json();

      if (Array.isArray(data)) {
        return { data, total };
      }
      return { data: [], total: 0 };
    } catch (e) {
      console.error('Failed to load paginated images', e);
      return { data: [], total: 0 };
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
      // ✅ Invalidate all related caches
      cacheService.invalidatePattern('image_stats_');
      cacheService.invalidatePattern('scene_images_');
    } catch (e) {
      console.error('Failed to delete generated image', e);
    }
  },

  // --- Queue Management ---
  async getQueueMetadata(): Promise<{ version: number } | null> {
    try {
      const data = await apiFetch(`/rest/v1/queue_metadata?id=queue_meta`);
      if (Array.isArray(data) && data.length > 0) {
        return { version: data[0].version || 0 };
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  // --- Queue Info (Optimized/Light Loading) ---
  async getQueueInfoCount(): Promise<number> {
    try {
      // Using the external count API as requested
      const response = await apiFetch(`/rest/v1/queue_info/_count`);
      const data = await response.json();
      return typeof data === 'number' ? data : (data.count || 0);
    } catch (e) {
      console.error('Failed to get queue info count', e);
      return 0;
    }
  },

  async loadQueueInfo(): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/queue_info`);
      if (Array.isArray(data)) return data;
      return [];
    } catch (e) {
      return [];
    }
  },

  async updateQueueMetadata(count: number, pendingCount: number) {
    try {
      const meta = { id: 'queue_meta', count, pending_count: pendingCount, last_modified: new Date().toISOString() };
      const existing = await apiFetch(`/rest/v1/queue_metadata?id=queue_meta`);
      if (Array.isArray(existing) && existing.length > 0) {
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
    } catch (e) {
      console.error('Failed to update queue metadata', e);
    }
  },

  async enqueue(item: QueueItem) {
    try {
      await apiFetch(`/rest/v1/queue`, {
        method: "POST",
        body: JSON.stringify(item)
      });
      // Also insert into queue_info
      await apiFetch(`/rest/v1/queue_info`, {
        method: "POST",
        body: JSON.stringify({
          id: item.id,
          status: item.status,
          created_at: item.created_at,
          scene_id: item.sceneSnapshot.id,
          profile_id: item.profileSnapshot.id
        })
      }).catch(e => console.error("Sync queue_info failed", e));

      // Touch metadata để trigger sync
      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to enqueue item", err);
    }
  },

  async touchQueueMetadata() {
    try {
      const existing = await apiFetch(`/rest/v1/queue_metadata?id=queue_meta`);
      const currentVersion = (Array.isArray(existing) && existing.length > 0) ? (existing[0].version || 0) : 0;
      const meta = { id: 'queue_meta', version: currentVersion + 1 };

      if (Array.isArray(existing) && existing.length > 0) {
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
    } catch (e) {
      // Ignore error
    }
  },

  async claimTask(taskId: string, workerId: string): Promise<boolean> {
    try {
      const result = await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: 'processing', worker_id: workerId, startedAt: new Date().toISOString() })
      });
      if (result.updated > 0) {
        // Update queue_info as well
        await apiFetch(`/rest/v1/queue_info?id=${encodeURIComponent(taskId)}`, {
          method: "PATCH",
          body: JSON.stringify({ status: 'processing', worker_id: workerId })
        }).catch(() => { });

        await this.touchQueueMetadata();
        return true;
      }
      return false;
    } catch (err) {
      return false;
    }
  },

  async completeTask(taskId: string) {
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(taskId)}`, {
        method: "DELETE"
      });
      // Also delete from queue_info
      await apiFetch(`/rest/v1/queue_info?id=${encodeURIComponent(taskId)}`, {
        method: "DELETE"
      }).catch(() => { });

      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to complete task", err);
    }
  },

  async failTask(taskId: string, error: string) {
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(taskId)}`, {
        method: "DELETE",
      });
      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to mark task as failed", err);
    }
  },

  async dequeue(itemId: string) {
    if (!itemId) return;
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(itemId)}`, {
        method: "DELETE"
      });
      // Also delete from queue_info
      await apiFetch(`/rest/v1/queue_info?id=${encodeURIComponent(itemId)}`, {
        method: "DELETE"
      }).catch(() => { });
    } catch (err) {
      console.error(`Failed to dequeue item ${itemId}`, err);
    }
  },

  async loadQueue(): Promise<QueueItem[]> {
    try {
      const data = await apiFetch(`/rest/v1/queue?_limit=1`);
      if (Array.isArray(data)) return data as QueueItem[];
      return [];
    } catch (error) {
      return [];
    }
  },

  async getTaskById(taskId: string): Promise<QueueItem | null> {
    try {
      const data = await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(taskId)}`);
      if (Array.isArray(data) && data.length > 0) return data[0] as QueueItem;
      return null;
    } catch (e) {
      return null;
    }
  },

  async setQueuePaused(isPaused: boolean) {
    await this.setSetting("queue_paused_state", isPaused);
  },

  async loadQueuePaused(): Promise<boolean> {
    const val = await this.getSetting("queue_paused_state");
    return val === true;
  },

  async bulkEnqueue(items: QueueItem[], onProgress?: (current: number, total: number) => void) {
    try {
      // Chunking strategy: 5 items per request to handle heavy snapshots
      const CHUNK_SIZE = 50;
      const chunks: QueueItem[][] = [];
      for (let i = 0; i < items.length; i += CHUNK_SIZE) {
        chunks.push(items.slice(i, i + CHUNK_SIZE));
      }

      console.log(`📦 Bulk Enqueue: ${items.length} items divided into ${chunks.length} chunks`);

      const results = [];
      let completedCount = 0;

      // Process chunks sequentially to prevent server overload and allow accurate progress feedback
      for (const chunk of chunks) {
        const result = await apiFetch(`/rest/v1/bulk/queue/insert`, {
          method: 'POST',
          body: JSON.stringify({ items: chunk })
        });
        results.push(result);

        // Update progress if callback provided
        completedCount += chunk.length;
        if (onProgress) {
          onProgress(completedCount, items.length);
        }
      }

      await this.touchQueueMetadata();

      // Process queue_info bulk insertion
      const lightInfos = items.map(t => ({
        id: t.id,
        status: t.status,
        created_at: t.created_at,
        worker_id: t.worker_id || null,
        scene_id: t.sceneSnapshot.id,
        profile_id: t.profileSnapshot.id
      }));

      // queue_info items are very light, so we can probably send them in one go, 
      // but let's chunk them too if they are many, just to be safe.
      const INFO_CHUNK_SIZE = 50;
      for (let i = 0; i < lightInfos.length; i += INFO_CHUNK_SIZE) {
        const chunk = lightInfos.slice(i, i + INFO_CHUNK_SIZE);
        await apiFetch(`/rest/v1/bulk/queue_info/insert`, {
          method: 'POST',
          body: JSON.stringify({ items: chunk })
        }).catch(err => console.error("Failed to update queue_info chunk", err));
      }

      return results.flatMap(r => r.items || []);
    } catch (err) {
      console.error("Failed to bulk enqueue", err);
      throw err;
    }
  },

  async bulkDeleteQueue(ids: string[]) {
    try {
      await apiFetch(`/rest/v1/bulk/queue/delete`, {
        method: 'POST',
        body: JSON.stringify({ ids })
      });
      console.log(`📦 Bulk Delete queue: ${ids.length} items`);
      await apiFetch(`/rest/v1/bulk/queue_info/delete`, {
        method: 'POST',
        body: JSON.stringify({ ids })
      });
      console.log(`📦 Bulk Delete queue_info: ${ids.length} items`);
      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to bulk delete queue", err);
    }
  },

  async clearQueue() {
    try {
      const currentQueue = await this.loadQueueInfo();
      if (currentQueue.length === 0) return;
      const ids = currentQueue.map(item => item.id);
      await this.bulkDeleteQueue(ids);
    } catch (err) {
      console.error("Error clearing queue", err);
    }
  },

  async loadQueueState(): Promise<{ queue: QueueItem[], queueInfoCount: number, isPaused: boolean } | null> {
    const queue = await this.loadQueue();
    const queueInfoCount = await this.getQueueInfoCount();
    const isPaused = await this.loadQueuePaused();
    return { queue, queueInfoCount, isPaused };
  },

  // --- Usage Logging ---
  async logUsage(data: {
    tracking_id: string | null;
    time_created: string;
    time_done: string;
    status: 'success' | 'failed';
    scene_id: string;
    shot_name: string;
    profile_id: string;
    error_message?: string;
    date_of?: string;
  }) {
    if (!data.tracking_id) return;

    try {
      // Use time_created to determine the correct table, 
      // ensuring logs go to the day the request started.
      const date = new Date(data.time_created);
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      data['date_of'] = `${yyyy}_${mm}_${dd}`;
      await apiFetch(`/rest/v1/tracking_user`, {
        method: 'POST',
        body: JSON.stringify(data)
      });
    } catch (e) {
      console.error("Failed to log usage", e);
    }
  },

  async loadTrackingLogs(date: Date): Promise<any[]> {
    try {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const dateOf = `${yyyy}_${mm}_${dd}`;

      const data = await apiFetch(`/rest/v1/tracking_user?date_of=${dateOf}&_sort=_created_at:desc&_offset=0&_limit=30`);
      if (Array.isArray(data)) return data;
      return [];
    } catch (e) {
      return [];
    }
  },

  async loadTrackingInfos(): Promise<Record<string, string>> {
    try {
      const data = await apiFetch(`/rest/v1/tracking_info`);
      const map: Record<string, string> = {};
      if (Array.isArray(data)) {
        data.forEach((row: any) => {
          if (row.id && row.name) map[row.id] = row.name;
        });
      }
      return map;
    } catch (e) {
      return {};
    }
  },

  async saveTrackingInfo(id: string, name: string) {
    try {
      const existing = await apiFetch(`/rest/v1/tracking_info?id=${encodeURIComponent(id)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/tracking_info?id=${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ name })
        });
      } else {
        await apiFetch(`/rest/v1/tracking_info`, {
          method: 'POST',
          body: JSON.stringify({ id, name })
        });
      }
    } catch (e) {
      console.error("Failed to save tracking info", e);
    }
  },

  // --- Workflow Management ---
  async saveWorkflow(workflow: any) {
    try {
      const existing = await apiFetch(`/rest/v1/config_workflows?id=${encodeURIComponent(workflow.id)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/config_workflows?id=${encodeURIComponent(workflow.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(workflow)
        });
      } else {
        await apiFetch(`/rest/v1/config_workflows`, {
          method: 'POST',
          body: JSON.stringify(workflow)
        });
      }
    } catch (e) {
      console.error("Failed to save workflow", e);
    }
  },

  async loadWorkflows(): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/config_workflows`);
      if (Array.isArray(data)) return data;
      return [];
    } catch (e) {
      return [];
    }
  },

  async deleteWorkflow(workflowId: string) {
    try {
      await apiFetch(`/rest/v1/config_workflows?id=${encodeURIComponent(workflowId)}`, {
        method: 'DELETE'
      });
    } catch (e) {
      console.error("Failed to delete workflow", e);
    }
  },

  // --- Thumbnail Management ---
  async getAllThumbnails(): Promise<{ bundles: Record<string, string>; outfits: Record<string, string>; scenes: Record<string, string> }> {
    try {
      const bundles: Record<string, string> = {};
      const outfits: Record<string, string> = {};
      const scenes: Record<string, string> = {};

      const [bundlesData, outfitsData, scenesData] = await Promise.all([
        apiFetch(`/rest/v1/generated_images?select=shot_bundle_id,url,imgBB,created_at&shot_bundle_id=not.is.null`),
        apiFetch(`/rest/v1/outfits_thumbnails`),
        apiFetch(`/rest/v1/scenes_thumbnails`)
      ]).catch((e) => {
        console.error("Failed to fetch thumbnails data in getAllThumbnails", e);
        return [[], [], []];
      });

      if (Array.isArray(bundlesData)) {
        const sorted = bundlesData.sort((a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        for (const img of sorted) {
          if (img.shot_bundle_id && !bundles[img.shot_bundle_id]) {
            bundles[img.shot_bundle_id] = img.imgBB || img.url;
          }
        }
      }

      if (Array.isArray(outfitsData)) {
        for (const img of outfitsData) {
          if (img.outfit_id && (img.imgBB || img.url)) {
            outfits[img.outfit_id] = img.imgBB || img.url;
          }
        }
      }

      if (Array.isArray(scenesData)) {
        for (const img of scenesData) {
          if (img.scene_id && (img.imgBB || img.url)) {
            scenes[img.scene_id] = img.imgBB || img.url;
          }
        }
      }

      return { bundles, outfits, scenes };
    } catch (e) {
      return { bundles: {}, outfits: {}, scenes: {} };
    }
  },

  async getBundleThumbnail(bundleId: string): Promise<string | null> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images?shot_bundle_id=${encodeURIComponent(bundleId)}`);
      if (Array.isArray(data) && data.length > 0) {
        const sorted = data.sort((a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        return sorted[0].imgBB || sorted[0].url;
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async getOutfitThumbnail(outfitId: string): Promise<string | null> {
    try {
      const data = await apiFetch(`/rest/v1/outfits_thumbnails?outfit_id=${encodeURIComponent(outfitId)}`);
      if (Array.isArray(data) && data.length > 0) {
        const sorted = data.sort((a: any, b: any) =>
          new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        );
        return sorted[0].imgBB || sorted[0].url;
      }
      return null;
    } catch (e) {
      return null;
    }
  }
};
