
import { CharacterProfile, Scene, QueueItem, ShotBundle, Outfit, Category } from "../types";
import BackendAPI from "./backendAPI";
import { cacheService } from "./cacheService";
import { storageService } from "./storageService";

import { API_URL, API_KEY, SCHEMA } from "../config";

let CURRENT_SCHEMA = SCHEMA;

// Domains that only queue without auto-generate
const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const QUEUE_ONLY_DOMAINS = (
  typeof process !== 'undefined' && process.env?.QUEUE_ONLY_DOMAINS
    ? process.env.QUEUE_ONLY_DOMAINS.split(',').map(d => d.trim()).filter(Boolean)
    : []
);
const IS_QUEUE_ONLY = QUEUE_ONLY_DOMAINS.includes(hostname);

console.log('🌐 API Domain:', API_URL);
console.log('🎯 Current Hostname:', hostname);
console.log('⚙️ Queue Only Mode:', IS_QUEUE_ONLY);

const getSchema = () => CURRENT_SCHEMA;
const setSchema = (schema: string) => {
  CURRENT_SCHEMA = schema;
  console.log('🔧 SCHEMA:', CURRENT_SCHEMA);
};

const api = new BackendAPI(API_URL, API_KEY, CURRENT_SCHEMA);

// ✅ Request deduplication
const pendingRequests = new Map<string, Promise<any>>();

const apiFetch = async (endpoint: string, options: RequestInit = {}, retries = 3, delay = 500): Promise<any> => {
  const key = `${endpoint}:${options.method || 'GET'}`;

  // Reuse in-flight request for GET
  if (!options.method || options.method === 'GET') {
    if (pendingRequests.has(key)) {
      console.log('🔄 Reusing in-flight request:', endpoint);
      return pendingRequests.get(key);
    }
  }

  const currentSchema = getSchema();
  console.log(`🌐 API Call: ${endpoint} | Schema: ${currentSchema}`);
  const headers = {
    "apikey": API_KEY,
    "Content-Type": "application/json",
    "X-Schema": currentSchema,
    ...options.headers,
  };

  const promise: Promise<any> = (async (): Promise<any> => {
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
    // ✅ Cache schema (no TTL - rarely changes)
    const cached = cacheService.get<string>('current_schema');
    if (cached) return cached;

    console.log('🔍 Loading current schema...');
    try {
      const data = await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
        headers: { "apikey": API_KEY, "X-Schema": "default" }
      }).then(r => r.json());
      console.log('📊 site_config data:', data);
      if (Array.isArray(data) && data.length > 0 && data[0].current_schema) {
        const schema = data[0].current_schema;
        console.log('✅ Loaded schema:', schema);
        setSchema(schema);
        cacheService.set('current_schema', schema, 60 * 60 * 1000); // 1 hour
        return schema;
      }
      console.log('⚠️ No schema found, using default: dev');
      setSchema("dev");
      cacheService.set('current_schema', 'dev', 60 * 60 * 1000);
      return "dev";
    } catch (e) {
      console.error('❌ Error loading schema:', e);
      setSchema("dev");
      return "dev";
    }
  },

  async saveCurrentSchema(schema: string) {
    console.log('💾 Saving schema:', schema);
    try {
      setSchema(schema);
      cacheService.invalidate('current_schema'); // Invalidate cache
      const existing = await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
        headers: { "apikey": API_KEY, "X-Schema": "default" }
      }).then(r => r.json());
      console.log('🔍 Existing config:', existing);

      if (Array.isArray(existing) && existing.length > 0) {
        console.log('🔄 PATCH existing record');
        const response = await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
          method: 'PATCH',
          headers: { "apikey": API_KEY, "Content-Type": "application/json", "X-Schema": "default" },
          body: JSON.stringify({ current_schema: schema })
        });
        console.log('📡 PATCH status:', response.status);
        const result = await response.json();
        console.log('✅ PATCH response:', result);
        if (!response.ok) {
          console.error('❌ PATCH failed:', response.status, result);
        }
      } else {
        console.log('✨ POST new record');
        const body = { id: 'site_config_id', current_schema: schema, available_schemas: 'dev,default' };
        console.log('📤 POST body:', body);
        const response = await fetch(`${API_URL}/rest/v1/site_config`, {
          method: 'POST',
          headers: { "apikey": API_KEY, "Content-Type": "application/json", "X-Schema": "default" },
          body: JSON.stringify(body)
        });
        console.log('📡 POST status:', response.status);
        const result = await response.json();
        console.log('✅ POST response:', result);
        if (!response.ok) {
          console.error('❌ POST failed:', response.status, result);
        }
      }
    } catch (e) {
      console.error('❌ Failed to save current schema', e);
    }
  },

  async listSchemas(): Promise<string[]> {
    // ✅ Cache schemas list
    const cached = cacheService.get<string[]>('schemas_list');
    if (cached) return cached;

    console.log('📋 Loading schemas list...');
    try {
      const response = await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
        headers: { "apikey": API_KEY, "X-Schema": "default" }
      });
      const data = await response.json();
      console.log('📊 site_config for schemas:', data);
      if (Array.isArray(data) && data.length > 0 && data[0].available_schemas) {
        const schemas = data[0].available_schemas.split(',');
        console.log('✅ Available schemas:', schemas);
        cacheService.set('schemas_list', schemas, 60 * 60 * 1000); // 1 hour
        return schemas;
      }
      console.log('⚠️ No schemas found, using default');
      const defaultSchemas = ['dev', 'default'];
      cacheService.set('schemas_list', defaultSchemas, 60 * 60 * 1000);
      return defaultSchemas;
    } catch (e) {
      console.error('❌ Error loading schemas:', e);
      return ['dev', 'default'];
    }
  },

  async createSchema(name: string) {
    try {
      const schemas = await this.listSchemas();
      if (!schemas.includes(name)) {
        schemas.push(name);
        await fetch(`${API_URL}/rest/v1/site_config?id=site_config_id`, {
          method: 'PATCH',
          headers: { "apikey": API_KEY, "Content-Type": "application/json", "X-Schema": "default" },
          body: JSON.stringify({ available_schemas: schemas.join(',') })
        });
      }

      await fetch(`${API_URL}/rest/v1/profiles`, {
        method: 'POST',
        headers: { "apikey": API_KEY, "Content-Type": "application/json", "X-Schema": name },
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
    } catch (err) {
      throw err;
    }
  },

  async deleteProfile(profileId: string) {
    await apiFetch(`/rest/v1/profiles?id=${encodeURIComponent(profileId)}`, {
      method: "DELETE"
    });
    cacheService.invalidate('profiles');
  },

  async loadProfiles(): Promise<CharacterProfile[]> {
    console.log('👤 loadProfiles: Starting...');
    // ✅ Cache profiles (5 min TTL)
    const cached = cacheService.get<CharacterProfile[]>('profiles');
    if (cached) {
      console.log('👤 loadProfiles: Returned from cache');
      return cached;
    }

    try {
      console.log('👤 loadProfiles: Fetching from API...');
      const data = await apiFetch(`/rest/v1/profiles`);
      console.log('👤 loadProfiles: API response received', Array.isArray(data) ? data.length : data);
      if (Array.isArray(data)) {
        const profiles = data.map((row: any) => row.data as CharacterProfile);
        const uniqueProfiles = new Map<string, CharacterProfile>();
        profiles.forEach(p => {
          if (p && p.id) uniqueProfiles.set(p.id, p);
        });
        const result = Array.from(uniqueProfiles.values());
        cacheService.set('profiles', result, 5 * 60 * 1000);
        console.log('👤 loadProfiles: Processed and cached');
        return result;
      }
      console.warn('👤 loadProfiles: Data is not an array', data);
      return [];
    } catch (error) {
      console.error('👤 loadProfiles: Error fetching profiles', error);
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
  async bulkSaveScenes(scenes: Scene[]) {
    try {
      await apiFetch(`/rest/v1/bulk/scenes/insert`, {
        method: 'POST',
        body: JSON.stringify({ items: scenes })
      });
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

  // --- Thumbnail Management ---
  async upsertSceneThumbnail(sceneId: string, url: string, imgBB: string | null) {
    try {
      const existing = await apiFetch(`/rest/v1/scenes_thumbnails?scene_id=${encodeURIComponent(sceneId)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/scenes_thumbnails?scene_id=${encodeURIComponent(sceneId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ url, imgBB, updated_at: new Date().toISOString() })
        });
      } else {
        await apiFetch(`/rest/v1/scenes_thumbnails`, {
          method: 'POST',
          body: JSON.stringify({ scene_id: sceneId, url, imgBB, created_at: new Date().toISOString() })
        });
      }
    } catch (e) {
      console.error("Failed to upsert scene thumbnail", e);
    }
  },

  async upsertOutfitThumbnail(outfitId: string, url: string, imgBB: string | null) {
    try {
      const existing = await apiFetch(`/rest/v1/outfits_thumbnails?outfit_id=${encodeURIComponent(outfitId)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/outfits_thumbnails?outfit_id=${encodeURIComponent(outfitId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ url, imgBB, updated_at: new Date().toISOString() })
        });
      } else {
        await apiFetch(`/rest/v1/outfits_thumbnails`, {
          method: 'POST',
          body: JSON.stringify({ outfit_id: outfitId, url, imgBB, created_at: new Date().toISOString() })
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
    } catch (e) {
      console.error('Failed to save generated image', e);
    }
  },

  async loadGeneratedImages(sceneId: string, profileId: string): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images?scene_id=${encodeURIComponent(sceneId)}&profile_id=${encodeURIComponent(profileId)}`);
      if (Array.isArray(data)) {
        return data.sort((a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      return [];
    } catch (e) {
      return [];
    }
  },

  async loadProfileGeneratedImages(profileId: string, limit: number = 20, offset: number = 0): Promise<any[]> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images?profile_id=${encodeURIComponent(profileId)}&_limit=${limit}&_offset=${offset}`);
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

  async loadProfileGeneratedImagesPaginated(profileId: string, page: number = 1, limit: number = 20, sort: string = 'created_at:desc'): Promise<{ data: any[], total: number }> {
    try {
      // Calculate offset
      const offset = (page - 1) * limit;
      // them cai nay vao sau khi fix duoc sort &_sort=${sort}
      const currentSchema = getSchema();
      const response = await fetch(`${API_URL}/rest/v1/generated_images?profile_id=${encodeURIComponent(profileId)}&_limit=${limit}&_offset=${offset}`, {
        headers: {
          "apikey": API_KEY,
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
        await this.touchQueueMetadata();
        return true;
      }
      return false;
    } catch (err) {
      return false;
    }
  },

  async updateTaskStatus(taskId: string, status: 'pending' | 'processing' | 'completed' | 'failed') {
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      await this.touchQueueMetadata();
    } catch (err) {
      console.error(`Failed to update task ${taskId} status`, err);
    }
  },

  async completeTask(taskId: string) {
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(taskId)}`, {
        method: "DELETE"
      });
      console.log(`Deleted queue item ${taskId}`);
      await apiFetch(`/rest/v1/queue_info?id=${encodeURIComponent(taskId)}`, {
        method: "DELETE"
      });
      console.log(`Deleted queue_info item ${taskId}`);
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
      await apiFetch(`/rest/v1/queue_info?id=${encodeURIComponent(taskId)}`, {
        method: "DELETE"
      });
      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to mark task as failed", err);
    }
  },

  async resetProcessing() {
    try {
      await apiFetch(`/rest/v1/queue?status=processing`, {
        method: "PATCH",
        body: JSON.stringify({ status: 'pending' })
      });
      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to reset processing", err);
    }
  },

  async dequeue(itemId: string) {
    if (!itemId) return;
    try {
      await apiFetch(`/rest/v1/queue?id=${encodeURIComponent(itemId)}`, {
        method: "DELETE"
      });
      console.log(`Deleted queue item ${itemId}`);
      await apiFetch(`/rest/v1/queue_info?id=${encodeURIComponent(itemId)}`, {
        method: "DELETE"
      });
      console.log(`Deleted queue_info item ${itemId}`);
    } catch (err) {
      console.error(`Failed to dequeue item ${itemId}`, err);
    }
  },

  async loadQueue(): Promise<QueueItem[]> {
    try {
      const data = await apiFetch(`/rest/v1/queue?_offset=0&_limit=2`);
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

  async bulkEnqueue(items: Omit<QueueItem, 'id' | 'created_at'>[]) {
    try {
      const response = await apiFetch(`/rest/v1/bulk/queue/insert`, {
        method: 'POST',
        body: JSON.stringify({ items })
      });
      await this.touchQueueMetadata();
      return response.items;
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
      await this.touchQueueMetadata();
    } catch (err) {
      console.error("Failed to bulk delete queue", err);
    }
  },

  async clearQueue() {
    try {
      const currentQueue = await this.loadQueue();
      if (currentQueue.length === 0) return;
      const ids = currentQueue.map(item => item.id);
      await this.bulkDeleteQueue(ids);
    } catch (err) {
      console.error("Error clearing queue", err);
    }
  },

  async loadQueueState(): Promise<{ queue: QueueItem[], isPaused: boolean } | null> {
    const queue = await this.loadQueue();
    const isPaused = await this.loadQueuePaused();
    return { queue, isPaused };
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
  }) {
    if (!data.tracking_id) {
      console.log(`not found tracking id to log usage`)
      return;
    }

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


  /**
   * Lưu prompt request đã sử dụng để generate image
   * @param imgId ID của generated image
   * @param promptRequest Request object gửi đến Gemini API (bao gồm model, contents, config)
   * 
   * Note: Base64 image data trong inlineData sẽ được thay thế bằng CDN URL
   * - Tính hash của image
   * - Tìm trong bảng all_identity_images (id = hash)
   * - Nếu có: dùng URL có sẵn
   * - Nếu không: upload lên CDN, tạo record mới với id = hash
   */
  async savePromptsUsage(imgId: string, promptRequest: any) {
    try {
      // Clone request object và xử lý parts để thay base64 bằng URL
      const cleanedRequest = {
        ...promptRequest,
        contents: {
          ...promptRequest.contents,
          parts: await Promise.all(promptRequest.contents.parts.map(async (r: any) => {
            if (r.inlineData?.data) {
              const base64Data = r.inlineData.data;

              // Tính hash
              const { hash } = await storageService.processBase64Image(base64Data, false);

              // Tìm trong all_identity_images
              const existing = await apiFetch(`/rest/v1/all_identity_images?id=${encodeURIComponent(hash)}`) as any[];

              let url: string;
              if (existing && existing.length > 0) {
                // Tìm thấy → dùng URL có sẵn
                url = existing[0].url;
              } else {
                // Không tìm thấy → upload và tạo record mới
                const uploaded = await storageService.uploadImage(base64Data);
                url = uploaded.url;

                // Lưu vào all_identity_images với id = hash
                await apiFetch(`/rest/v1/all_identity_images`, {
                  method: 'POST',
                  body: JSON.stringify({ id: hash, url })
                });
              }

              return {
                ...r,
                inlineData: {
                  ...r.inlineData,
                  data: url
                }
              };
            }
            return r;
          }))
        }
      };

      const promptData = {
        imgId: imgId,
        request: cleanedRequest
      }
      const existing = await apiFetch(`/rest/v1/usage_prompts?id=${encodeURIComponent(imgId)}`) as any[];
      if (existing && existing.length > 0) {
        await apiFetch(`/rest/v1/usage_prompts?id=${encodeURIComponent(imgId)}`, {
          method: 'PATCH',
          body: JSON.stringify(promptData)
        });
      } else {
        await apiFetch(`/rest/v1/usage_prompts`, {
          method: 'POST',
          body: JSON.stringify(promptData)
        });
      }
    } catch (e) {
      console.error("Failed to save usage_prompts", e);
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
      const data = await apiFetch(`/rest/v1/generated_images`);
      const bundles: Record<string, string> = {};
      const outfits: Record<string, string> = {};
      const scenes: Record<string, string> = {};

      if (Array.isArray(data)) {
        const sorted = data.sort((a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        for (const img of sorted) {
          if (img.shot_bundle_id && !bundles[img.shot_bundle_id]) {
            bundles[img.shot_bundle_id] = img.url;
          }
          if (img.outfit_id && !outfits[img.outfit_id]) {
            outfits[img.outfit_id] = img.url;
          }
          if (img.scene_id && !scenes[img.scene_id]) {
            scenes[img.scene_id] = img.url;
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
        return sorted[0].url;
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async getOutfitThumbnail(outfitId: string): Promise<string | null> {
    try {
      const data = await apiFetch(`/rest/v1/generated_images?outfit_id=${encodeURIComponent(outfitId)}`);
      if (Array.isArray(data) && data.length > 0) {
        const sorted = data.sort((a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        return sorted[0].url;
      }
      return null;
    } catch (e) {
      return null;
    }
  }
};
