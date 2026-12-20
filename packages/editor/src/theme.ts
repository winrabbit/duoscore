export type ThemeSetting = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'duoscore.theme';

export function isExplicitTheme(setting: ThemeSetting | string | undefined): setting is 'light' | 'dark' {
  return setting === 'light' || setting === 'dark';
}

export function getStoredTheme(): ResolvedTheme | null {
  try {
    const value = typeof localStorage !== 'undefined' ? localStorage.getItem(THEME_STORAGE_KEY) : null;
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function setStoredTheme(theme: ResolvedTheme | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (theme === null) localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* storage may be unavailable */
  }
}

export function getSystemTheme(): ResolvedTheme {
  try {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    /* ignore */
  }
  return 'light';
}

/** Resolution order for `auto`: manual choice → prefers-color-scheme. */
export function resolveTheme(setting: ThemeSetting | string = 'auto'): ResolvedTheme {
  if (setting === 'light' || setting === 'dark') return setting;
  return getStoredTheme() ?? getSystemTheme();
}

export function applyThemeToElement(element: HTMLElement, theme: ResolvedTheme): void {
  element.setAttribute('data-duoscore-theme', theme);
  element.style.colorScheme = theme;
}

export function watchSystemTheme(callback: (theme: ResolvedTheme) => void): () => void {
  try {
    if (typeof matchMedia !== 'function') return () => undefined;
    const query = matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => callback(event.matches ? 'dark' : 'light');
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', handler);
      return () => query.removeEventListener('change', handler);
    }
    const legacy = query as unknown as {
      addListener?: (fn: (event: MediaQueryListEvent) => void) => void;
      removeListener?: (fn: (event: MediaQueryListEvent) => void) => void;
    };
    legacy.addListener?.(handler);
    return () => legacy.removeListener?.(handler);
  } catch {
    return () => undefined;
  }
}
