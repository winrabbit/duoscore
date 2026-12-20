// Node 26 exposes an experimental localStorage accessor that is unavailable
// without --localstorage-file and can shadow jsdom's implementation. Provide a
// small in-memory Storage so tests exercise the same persistence paths.

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

let needsPolyfill = false;
try {
  if (typeof localStorage === 'undefined' || localStorage === null) needsPolyfill = true;
  else localStorage.getItem('__duoscore_probe__');
} catch {
  needsPolyfill = true;
}

if (needsPolyfill) {
  const storage = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  if (typeof window !== 'undefined') {
    try {
      Object.defineProperty(window, 'localStorage', { value: storage, configurable: true, writable: true });
    } catch {
      /* ignore */
    }
  }
}
