import DefaultTheme from 'vitepress/theme';
import { onMounted, onUnmounted } from 'vue';
import { DUOSCORE_THEME_CSS } from '@duoscore/render';
import {
  LANG_STORAGE_KEY,
  THEME_STORAGE_KEY,
  getStoredLanguage,
  getStoredTheme,
  resolveTheme,
  setStoredLanguage,
  setStoredTheme,
  watchSystemTheme,
} from '@duoscore/editor';
import './custom.css';

const LANGUAGE_VISITED_KEY = 'duoscore.docs.visited';
const VITEPRESS_APPEARANCE_KEY = 'vitepress-theme-appearance';

function normalizedBase(): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/docs/';
  return base.endsWith('/') ? base : `${base}/`;
}

function localeFromPath(pathname: string, base = normalizedBase()): 'en' | 'zh' {
  const relativePath = pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\//, '');
  return relativePath === 'zh' || relativePath.startsWith('zh/') ? 'zh' : 'en';
}

function swapLocalePath(pathname: string, target: 'en' | 'zh', base = normalizedBase()): string {
  const relativePath = pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\//, '');
  const withoutLocale = relativePath === 'zh' ? '' : relativePath.replace(/^zh\//, '');
  const nextRelative = target === 'zh' ? (withoutLocale ? `zh/${withoutLocale}` : 'zh/') : withoutLocale;
  return `${base}${nextRelative}`;
}

function browserLocale(): 'en' | 'zh' {
  return typeof navigator !== 'undefined' && (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export default {
  extends: DefaultTheme,
  setup() {
    let observer: MutationObserver | null = null;
    let clickHandler: ((event: MouseEvent) => void) | null = null;
    let storageHandler: ((event: StorageEvent) => void) | null = null;
    let languageChangeHandler: (() => void) | null = null;
    let unwatchSystemTheme: (() => void) | null = null;
    let syncingTheme = false;
    let themeResetTimer: ReturnType<typeof setTimeout> | null = null;

    const applyThemeToDocument = (theme: 'light' | 'dark'): void => {
      const isDark = theme === 'dark';
      syncingTheme = true;
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.setAttribute('data-duoscore-theme', theme);
      document.documentElement.style.colorScheme = theme;
      try {
        localStorage.setItem(VITEPRESS_APPEARANCE_KEY, isDark ? 'dark' : 'light');
      } catch {
        /* storage may be unavailable */
      }
      if (themeResetTimer !== null) clearTimeout(themeResetTimer);
      themeResetTimer = setTimeout(() => {
        syncingTheme = false;
        themeResetTimer = null;
      }, 0);
    };

    const applyThemeFromPreference = (): void => {
      applyThemeToDocument(resolveTheme('auto'));
    };

    const navigateForLocale = (target: 'en' | 'zh'): void => {
      const current = localeFromPath(window.location.pathname);
      if (current === target) return;
      const nextPath = swapLocalePath(window.location.pathname, target);
      window.location.replace(`${nextPath}${window.location.search}${window.location.hash}`);
    };

    const syncLanguageFromPreference = (initial: boolean): void => {
      const stored = getStoredLanguage();
      if (stored === 'zh' || stored === 'en') {
        if (initial) {
          try {
            window.sessionStorage.setItem(LANGUAGE_VISITED_KEY, '1');
          } catch {
            /* ignore */
          }
        }
        navigateForLocale(stored);
        return;
      }
      if (!initial) {
        navigateForLocale(browserLocale());
        return;
      }
      // First visit without a saved choice: follow browser language on directory entries.
      try {
        const alreadyVisited = window.sessionStorage.getItem(LANGUAGE_VISITED_KEY);
        const base = normalizedBase();
        const path = window.location.pathname;
        if (!alreadyVisited && path.endsWith('/')) {
          window.sessionStorage.setItem(LANGUAGE_VISITED_KEY, '1');
          const current = localeFromPath(path, base);
          const desired = browserLocale();
          if (current !== desired) navigateForLocale(desired);
        } else if (!alreadyVisited) {
          window.sessionStorage.setItem(LANGUAGE_VISITED_KEY, '1');
        }
      } catch {
        /* ignore */
      }
    };

    onMounted(() => {
      // Share the duoscore design tokens with the API docs.
      if (!document.getElementById('duoscore-theme-tokens')) {
        const style = document.createElement('style');
        style.id = 'duoscore-theme-tokens';
        style.textContent = DUOSCORE_THEME_CSS;
        document.head.appendChild(style);
      }

      // Apply the main site's theme and language preferences.
      applyThemeFromPreference();
      syncLanguageFromPreference(true);

      const syncThemeAttribute = () => {
        const isDark = document.documentElement.classList.contains('dark');
        const theme = isDark ? 'dark' : 'light';
        document.documentElement.setAttribute('data-duoscore-theme', theme);
        document.documentElement.style.colorScheme = theme;
        if (!syncingTheme) setStoredTheme(theme);
      };
      observer = new MutationObserver(syncThemeAttribute);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

      unwatchSystemTheme = watchSystemTheme(() => {
        if (!getStoredTheme()) applyThemeFromPreference();
      });

      // Remember the locale a visitor chooses so the landing page, marketplace and docs stay in sync.
      clickHandler = (event: MouseEvent) => {
        const target = event.target as Element | null;
        const anchor = target?.closest?.('a') as HTMLAnchorElement | null;
        if (!anchor) return;
        if (anchor.target && anchor.target !== '_self') return;
        let url: URL;
        try {
          url = new URL(anchor.href, window.location.href);
        } catch {
          return;
        }
        if (url.origin !== window.location.origin) return;
        const base = normalizedBase();
        if (!url.pathname.startsWith(base)) return;
        const targetLocale = localeFromPath(url.pathname, base);
        if (targetLocale !== localeFromPath(window.location.pathname, base)) {
          setStoredLanguage(targetLocale);
        }
      };
      document.addEventListener('click', clickHandler);

      storageHandler = (event: StorageEvent) => {
        if (event.key === null || event.key === THEME_STORAGE_KEY) applyThemeFromPreference();
        if (event.key === null || event.key === LANG_STORAGE_KEY) syncLanguageFromPreference(false);
      };
      window.addEventListener('storage', storageHandler);

      languageChangeHandler = () => {
        if (!getStoredLanguage()) syncLanguageFromPreference(false);
      };
      window.addEventListener('languagechange', languageChangeHandler);
    });

    onUnmounted(() => {
      observer?.disconnect();
      unwatchSystemTheme?.();
      if (themeResetTimer !== null) clearTimeout(themeResetTimer);
      if (clickHandler) document.removeEventListener('click', clickHandler);
      if (storageHandler) window.removeEventListener('storage', storageHandler);
      if (languageChangeHandler) window.removeEventListener('languagechange', languageChangeHandler);
    });
  },
};
