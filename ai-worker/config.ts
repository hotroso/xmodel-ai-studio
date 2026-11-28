const env = typeof process !== 'undefined' && process.env ? process.env : ({} as Record<string, string | undefined>);

export const API_URL = env.API_URL || "http://localhost:3000";
export const API_KEY = env.BACKEND_API_KEY || env.API_KEY || "dev-api-key-change-me";
export const SCHEMA = env.SCHEMA || "default";
export const GEMINI_API_KEY = env.GEMINI_API_KEY || env.API_KEY || "";
export const CDN_URL = (env.CDN_URL || "http://localhost:8081/images").replace(/\/+$/, "");
export const STORAGE_PATH = env.STORAGE_PATH || "/data/cdn/images";
