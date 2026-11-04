/**
 * Small async key-value store over localStorage — the browser stand-in for
 * React Native's AsyncStorage. Keeps the async API so callers stay the same,
 * and degrades to a no-op where storage is unavailable (SSR, private mode).
 */
function store(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export const storage = {
  async getItem(key: string): Promise<string | null> {
    return store()?.getItem(key) ?? null;
  },
  async setItem(key: string, value: string): Promise<void> {
    store()?.setItem(key, value);
  },
  async removeItem(key: string): Promise<void> {
    store()?.removeItem(key);
  },
};
