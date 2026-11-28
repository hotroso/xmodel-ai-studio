export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
export const SCHEMA = import.meta.env.VITE_SCHEMA || "default";
export const IS_QUEUE_ONLY = import.meta.env.VITE_QUEUE_ONLY !== "false";

const TOKEN_KEY = "xmodel_jwt_token";
const USER_KEY = "xmodel_auth_user";

export interface AuthUser {
  username: string;
  role: string;
  authType?: string;
}

export const authService = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  getUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  setSession(token: string, user: AuthUser) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "X-Schema": SCHEMA,
    };
    const token = this.getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    } else if (import.meta.env.VITE_API_KEY) {
      // Optional legacy fallback if explicitly configured
      headers["apikey"] = import.meta.env.VITE_API_KEY;
    }
    return headers;
  },

  notifyUnauthorized() {
    this.clearSession();
    window.dispatchEvent(new CustomEvent("xmodel:unauthorized"));
  },

  async getConfig(): Promise<{ authEnabled: boolean; version: string }> {
    const res = await fetch(`${API_URL}/auth/config`);
    if (!res.ok) {
      throw new Error(`Cannot reach backend at ${API_URL} (HTTP ${res.status})`);
    }
    return res.json();
  },

  async login(username: string, password: string): Promise<{ token: string; user: AuthUser }> {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Login failed (${res.status})`);
    }
    this.setSession(data.token, data.user);
    return data;
  },

  async verifySession(): Promise<AuthUser | null> {
    const token = this.getToken();
    if (!token) return null;
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      this.clearSession();
      return null;
    }
    const data = await res.json();
    if (data.user) {
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      return data.user;
    }
    return null;
  },
};
