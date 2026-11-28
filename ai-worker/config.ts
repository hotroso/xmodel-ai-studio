const env = typeof process !== 'undefined' && process.env ? process.env : ({} as Record<string, string | undefined>);

function parseGeminiKeys(): string[] {
  const list: string[] = [];
  if (env.GEMINI_API_KEYS) {
    env.GEMINI_API_KEYS.split(',').forEach((k) => {
      const trimmed = k.trim();
      if (trimmed) list.push(trimmed);
    });
  }
  if (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim()) {
    list.push(env.GEMINI_API_KEY.trim());
  }
  if (env.API_KEY && env.API_KEY.trim() && !list.includes(env.API_KEY.trim())) {
    list.push(env.API_KEY.trim());
  }
  return [...new Set(list)];
}

export const API_URL = env.API_URL || "http://localhost:3000";
export const API_KEY = env.INTERNAL_API_KEY || env.BACKEND_API_KEY || "internal-worker-key-change-me";
export const SCHEMA = env.SCHEMA || "default";
export const GEMINI_API_KEYS = parseGeminiKeys();
export const GEMINI_API_KEY = GEMINI_API_KEYS[0] || "";
export const GEMINI_MODEL = env.GEMINI_MODEL || "gemini-3.1-flash-image";
export const GEMINI_IMAGE_SIZE = env.GEMINI_IMAGE_SIZE || "";
export const GEMINI_SAFETY_THRESHOLD = env.GEMINI_SAFETY_THRESHOLD || "BLOCK_MEDIUM_AND_ABOVE";
export const DEFAULT_ASPECT_RATIO = (env.DEFAULT_ASPECT_RATIO || "9:16") as "1:1" | "3:4" | "4:3" | "9:16" | "16:9";
export const CDN_URL = (env.CDN_URL || "http://localhost:8081/images").replace(/\/+$/, "");
export const STORAGE_PATH = env.STORAGE_PATH || "/data/cdn/images";
