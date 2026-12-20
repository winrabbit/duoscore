import DefaultTheme from 'vitepress/theme';
import { onMounted, onUnmounted } from 'vue';
import { DUOSCORE_THEME_CSS } from '@duoscore/render';
import { getStoredLanguage, setStoredLanguage } from '@duoscore/editor';
import './custom.css';

const LANGUAGE_VISITED_KEY = 'duoscore.docs.visited';

export default {
  extends: DefaultTheme,
  setup() {
    let observer: MutationObserver | null = null;
    let clickHandler: ((event: MouseEvent) => void) | null = null;

    onMounted(() => {
      // Share the duoscore design tokens with the API docs.
      if (!document.getElementById('duoscore-theme-tokens')) {
        const style = document.createElement('style');
        style.id = 'duoscore-theme-tokens';
        style.textContent = DUOSCORE_THEME_CSS;
        document.head.appendChild(style);
      }

      const syncThemeAttribute = () => {
        const isDark = document.documentElement.classList.contains('dark');
        document.documentElement.setAttribute('data-duoscore-theme', isDark ? 'dark' : 'light');
        document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      };
      syncThemeAttribute();
      observer = new MutationObserver(syncThemeAttribute);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

      // Remember the locale a visitor chooses so the landing page and docs stay in sync.
      clickHandler = (event: MouseEvent) => {
        const target = event.target as Element | null;
        const anchor = target?.closest?.('a') as HTMLAnchorElement | null;
        if (!anchor) return;
        const href = anchor.getAttribute('href') ?? '';
        if (!href || href.startsWith('http')) return;
        if (href.includes('/zh/')) setStoredLanguage('zh');
        else if (href.startsWith('/docs/') || href.startsWith('/') === false) setStoredLanguage('en');
      };
      document.addEventListener('click', clickHandler);

      // First visit: respect the stored/browser language similar to the landing page.
      try {
        const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/docs/';
        const normalizedBase = base.endsWith('/') ? base : `${base}/`;
        const path = window.location.pathname;
        const alreadyVisited = window.sessionStorage.getItem(LANGUAGE_VISITED_KEY);
        if (!alreadyVisited && !path.startsWith(`${normalizedBase}zh/`) && path.endsWith('/')) {
          window.sessionStorage.setItem(LANGUAGE_VISITED_KEY, '1');
          const stored = getStoredLanguage();
          const browserIsZh =
            typeof navigator !== 'undefined' && (navigator.language || '').toLowerCase().startsWith('zh');
          if (stored === 'zh' || (!stored && browserIsZh)) {
            window.location.replace(`${normalizedBase}zh/`);
          }
        } else if (!alreadyVisited) {
          window.sessionStorage.setItem(LANGUAGE_VISITED_KEY, '1');
        }
      } catch {
        /* ignore */
      }
    });

    onUnmounted(() => {
      observer?.disconnect();
      if (clickHandler) document.removeEventListener('click', clickHandler);
    });
  },
};
