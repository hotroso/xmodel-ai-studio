export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
export const API_KEY = import.meta.env.VITE_API_KEY || "";
export const CDN_URL = (import.meta.env.VITE_CDN_URL || "http://localhost:8081").replace(/\/+$/, "");
export const SCHEMA = import.meta.env.VITE_SCHEMA || "default";
export const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || "gemini-3.1-flash-image";
export const LIMIT_PER_PAGE = 20;
