import { create } from "zustand";
import { api } from "@/services/api";
import type { ThemeMode, UserPreferences, UserProfile } from "@/types/webmorph";
import { broadcastWindowSync } from "@/utils/windowSync";

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  preferences: UserPreferences | null;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, fullName: string, password: string, role?: string) => Promise<void>;
  logout: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  applyThemeAndAccessibility: (prefs: UserPreferences | null) => void;
}

export function applyThemeOverride(theme: ThemeMode, broadcast = true): void {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="color-scheme"]');
  try {
    if (theme === "system") {
      localStorage.removeItem("webmorph-color-scheme");
      if (meta) meta.setAttribute("content", "light dark");
      delete root.dataset.theme;
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.classList.toggle("dark", prefersDark);
    } else {
      localStorage.setItem("webmorph-color-scheme", theme);
      if (meta) meta.setAttribute("content", theme);
      root.dataset.theme = theme;
      root.classList.toggle("dark", theme === "dark");
    }
  } catch {
    root.classList.toggle("dark", theme === "dark");
  }
  if (broadcast) {
    broadcastWindowSync({ type: "THEME_SYNC", theme });
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: (() => {
    try {
      return localStorage.getItem("webmorph-token");
    } catch {
      return null;
    }
  })(),
  user: null,
  preferences: null,
  isInitialized: false,
  isLoading: false,
  error: null,

  applyThemeAndAccessibility: (prefs) => {
    const root = document.documentElement;
    if (!prefs) return;
    applyThemeOverride(prefs.theme);
    root.dataset.highContrast = String(prefs.high_contrast);
    root.dataset.reducedMotion = String(prefs.reduced_motion);
    root.dataset.largeText = String(prefs.large_text);
    root.dataset.density = prefs.density;
  },

  initialize: async () => {
    const token = get().token;
    if (!token) {
      set({ isInitialized: true, user: null, preferences: null });
      return;
    }
    set({ isLoading: true });
    try {
      const [user, preferences] = await Promise.all([api.me(), api.getPreferences()]);
      get().applyThemeAndAccessibility(preferences);
      set({ user, preferences, isInitialized: true, isLoading: false, error: null });
    } catch {
      try {
        localStorage.removeItem("webmorph-token");
      } catch {
        // ignore
      }
      set({ token: null, user: null, preferences: null, isInitialized: true, isLoading: false });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.login({ email, password });
      try {
        localStorage.setItem("webmorph-token", res.access_token);
      } catch {
        // ignore
      }
      set({ token: res.access_token, user: res.user });
      const prefs = await api.getPreferences();
      get().applyThemeAndAccessibility(prefs);
      set({ preferences: prefs, isLoading: false, isInitialized: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign in failed";
      set({ error: msg, isLoading: false });
      throw err;
    }
  },

  register: async (email, fullName, password, role) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.register({ email, full_name: fullName, password, role });
      try {
        localStorage.setItem("webmorph-token", res.access_token);
      } catch {
        // ignore
      }
      set({ token: res.access_token, user: res.user });
      const prefs = await api.getPreferences();
      get().applyThemeAndAccessibility(prefs);
      set({ preferences: prefs, isLoading: false, isInitialized: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration failed";
      set({ error: msg, isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await api.logout();
    } catch {
      // still clear client session even if token already expired
    }
    try {
      localStorage.removeItem("webmorph-token");
    } catch {
      // ignore
    }
    set({ token: null, user: null, preferences: null, error: null });
  },

  updatePreferences: async (patch) => {
    const updated = await api.updatePreferences(patch);
    get().applyThemeAndAccessibility(updated);
    set({ preferences: updated });
  },
}));
