import { useEffect, useMemo, useRef, useState } from 'react';
import { buildDemoScore } from '@duoscore/core';
import {
  LANG_STORAGE_KEY,
  THEME_STORAGE_KEY,
  getStoredTheme,
  resolveTheme,
  resolveLanguage,
  setStoredLanguage,
  setStoredTheme,
  watchSystemTheme,
} from '@duoscore/editor';
import type { DuoScoreEditor, KnownLanguage, ResolvedTheme } from '@duoscore/editor';
import { renderScore } from '@duoscore/render';
import { DemoEditor } from './DemoEditor';
import { createSiteTranslator, type SiteLang } from './i18n';

const DOCS_URL = import.meta.env.VITE_DOCS_URL || '/docs/';
const LIVE_URL = import.meta.env.VITE_LIVE_URL || 'https://duoscore.codists.space';
const GITHUB_URL = import.meta.env.VITE_GITHUB_URL || 'https://github.com/winrabbit/duoscore';
const MARKETPLACE_URL = import.meta.env.VITE_MARKETPLACE_URL || '/marketplace/';
const NPM_URL = 'https://www.npmjs.com/package/@duoscore/editor';

const NPM_SNIPPET = `import { createEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const editor = createEditor({
  container: document.querySelector('#score'),
  score: createDemoScore(),
  view: 'auto',           // staff | jianpu (remembered)
  lang: 'auto',           // auto | en | zh
  theme: 'auto',          // auto | light | dark
  importEnabled: true,    // toggle import / export via API
  exportEnabled: true,
  themeEnabled: true,     // false follows system color scheme
  languageEnabled: true,  // false follows browser language
});

editor.attachAudioElement(audioEl); // sync to an external audio clock
editor.play();`;

const SCRIPT_SNIPPET = `<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>

<duoscore-editor
  view="jianpu"
  lang="auto"
  theme="auto"
  src="/scores/demo.json">
</duoscore-editor>

<script>
  const el = document.querySelector('duoscore-editor');
  el.setLoopRange(8, 16);
  el.play();
  el.addEventListener('change', (e) => save(e.detail.score));
</script>`;

const SPECIMEN_SEQUENCE = [
  { degree: 3, duration: 1 },
  { degree: 3, duration: 1 },
  { degree: 4, duration: 1 },
  { degree: 5, duration: 1 },
  { degree: 4, duration: 1 },
  { degree: 3, duration: 1 },
  { degree: 2, duration: 1 },
  { degree: 1, duration: 1 },
];

const PACKAGE_KEYS: Array<{ name: string; key: string }> = [
  { name: '@duoscore/core', key: 'core' },
  { name: '@duoscore/render', key: 'render' },
  { name: '@duoscore/player', key: 'player' },
  { name: '@duoscore/editor', key: 'editor' },
  { name: '@duoscore/io', key: 'io' },
  { name: '@duoscore/embed', key: 'embed' },
  { name: '@duoscore/react', key: 'react' },
];

const FEATURE_CARDS: Array<{ id: string; span: string }> = [
  { id: 'dual', span: 'span-7' },
  { id: 'input', span: 'span-5' },
  { id: 'play', span: 'span-5' },
  { id: 'sync', span: 'span-7' },
  { id: 'io', span: 'span-7' },
  { id: 'loop', span: 'span-5' },
  { id: 'grace', span: 'span-4' },
  { id: 'watermark', span: 'span-4' },
  { id: 'readonly', span: 'span-4' },
  { id: 'embed', span: 'span-4' },
  { id: 'i18n', span: 'span-4' },
  { id: 'mit', span: 'span-4' },
  { id: 'plugins', span: 'span-12' },
];

function ArrowIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" />
    </svg>
  );
}

function FeatureIcon({ id }: { id: string }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (id) {
    case 'dual':
      return (
        <svg {...common}>
          <path d="M4 7h16M4 12h16M4 17h16" opacity="0.35" />
          <path d="M7 5v6M11 5v6M17 13v6M14 19h6" />
          <circle cx="7" cy="15" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="11" cy="15" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'play':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'loop':
      return (
        <svg {...common}>
          <path d="M17 3l4 4-4 4" />
          <path d="M3 11V9a2 2 0 0 1 2-2h16" />
          <path d="M7 21l-4-4 4-4" />
          <path d="M21 13v2a2 2 0 0 1-2 2H3" />
        </svg>
      );
    case 'input':
      return (
        <svg {...common}>
          <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
          <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
        </svg>
      );
    case 'embed':
      return (
        <svg {...common}>
          <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />
        </svg>
      );
    case 'i18n':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
        </svg>
      );
    case 'sync':
      return (
        <svg {...common}>
          <path d="M4 12a8 8 0 0 1 13.7-5.7L20 8" />
          <path d="M20 4v4h-4" />
          <path d="M20 12a8 8 0 0 1-13.7 5.7L4 16" />
          <path d="M4 20v-4h4" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'io':
      return (
        <svg {...common}>
          <path d="M12 15V4M8 8l4-4 4 4" />
          <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
        </svg>
      );
    case 'grace':
      return (
        <svg {...common}>
          <path d="M13 5v11.5" />
          <circle cx="10.5" cy="17" r="2.5" />
          <path d="M20 3v7" />
          <circle cx="18" cy="10.5" r="1.6" />
        </svg>
      );
    case 'watermark':
      return (
        <svg {...common}>
          <path d="M5 20h14M6 16h12l-1-4H7l-1 4Z" />
          <path d="M9 12V6a3 3 0 0 1 6 0v6" />
        </svg>
      );
    case 'readonly':
      return (
        <svg {...common}>
          <rect x="4" y="10" width="16" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2" />
        </svg>
      );
    case 'plugins':
      return (
        <svg {...common}>
          <path d="M9 3h6v3a2 2 0 1 0 0 4v3h3a2 2 0 1 1 0 4h-3v4H9v-3a2 2 0 1 1 0-4V7h3V6a2 2 0 1 1-4 0V3Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 7.5-2" />
          <circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <button type="button" className={copied ? 'copy-btn is-copied' : 'copy-btn'} onClick={copy}>
      {copied ? copiedLabel : label}
    </button>
  );
}

function renderHighlightedLine(line: string) {
  const tokens = line.split(
    /(\/\/.*$|'[^']*'|"[^"]*"|`[^`]*`|\b(?:import|from|const|let|var|export|return|async|await|new|function|if|else)\b)/g,
  );
  return tokens
    .filter((token) => token !== '')
    .map((token, index) => {
      let className = 'code-token';
      if (token.startsWith('//')) className = 'code-token code-comment';
      else if (/^['"`]/.test(token)) className = 'code-token code-string';
      else if (/^(import|from|const|let|var|export|return|async|await|new|function|if|else)$/.test(token)) {
        className = 'code-token code-keyword';
      }
      return (
        <span key={index} className={className}>
          {token}
        </span>
      );
    });
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="code-block">
      <code>
        {code.split('\n').map((line, index) => (
          <span className="code-line" key={index}>
            <span className="code-line-num" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="code-line-content">{renderHighlightedLine(line)}</span>
          </span>
        ))}
      </code>
    </pre>
  );
}

/** Reveal sections as they scroll into view; falls back to visible for reduced motion / old browsers. */
function useReveal(): void {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (elements.length === 0) return;
    const reduced =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      elements.forEach((element) => element.classList.add('is-revealed'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 },
    );
    elements.forEach((element) => observer.observe(element));
    // Safety net so content is never left hidden if the observer is throttled.
    const fallbackTimer = window.setTimeout(() => {
      elements.forEach((element) => element.classList.add('is-revealed'));
    }, 1800);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, []);
}

export function App() {
  const [lang, setLang] = useState<SiteLang>(() => (resolveLanguage('auto') === 'zh' ? 'zh' : 'en'));
  const [theme, setTheme] = useState<ResolvedTheme>(() => resolveTheme('auto'));
  const editorRef = useRef<DuoScoreEditor | null>(null);
  const t = useMemo(() => createSiteTranslator(lang).t, [lang]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = lang === 'zh' ? 'DuoScore — 一份乐谱，两种记谱。' : 'DuoScore — One score. Two notations.';
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-duoscore-theme', theme);
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#171411' : '#fffdf8');
  }, [theme]);

  useEffect(() => {
    return watchSystemTheme((systemTheme) => {
      if (!getStoredTheme()) setTheme(systemTheme);
      editorRef.current?.setTheme('auto');
    });
  }, []);

  // Keep language and theme in sync with the plugin marketplace (shared localStorage keys).
  useEffect(() => {
    const onStorage = (event: StorageEvent): void => {
      if (event.key === null || event.key === LANG_STORAGE_KEY) {
        setLang(resolveLanguage('auto') === 'zh' ? 'zh' : 'en');
        editorRef.current?.setLanguage('auto');
      }
      if (event.key === null || event.key === THEME_STORAGE_KEY) {
        setTheme(resolveTheme('auto'));
        editorRef.current?.setTheme('auto');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useReveal();

  const toggleLanguage = () => {
    const next: SiteLang = lang === 'en' ? 'zh' : 'en';
    setStoredLanguage(next);
    setLang(next);
    editorRef.current?.setLanguage('auto');
  };

  const toggleTheme = () => {
    const next: ResolvedTheme = theme === 'dark' ? 'light' : 'dark';
    setStoredTheme(next);
    setTheme(next);
    editorRef.current?.setTheme('auto');
  };

  const handleEditorLanguageChange = (next: KnownLanguage) => {
    if (next === 'en' || next === 'zh') setLang(next);
  };

  const handleEditorThemeChange = (next: ResolvedTheme) => {
    setTheme(next);
  };

  const specimenScore = useMemo(() => buildDemoScore(0, SPECIMEN_SEQUENCE, { tempo: 108 }), []);
  const jianpuSvg = useMemo(
    () =>
      renderScore(specimenScore, {
        view: 'jianpu',
        width: 470,
        showTitle: false,
        showLyrics: false,
        padding: 14,
      }),
    [specimenScore],
  );
  const staffSvg = useMemo(
    () =>
      renderScore(specimenScore, {
        view: 'staff',
        width: 470,
        showTitle: false,
        showLyrics: false,
        padding: 14,
      }),
    [specimenScore],
  );

  return (
    <>
      <a className="skip-link" href="#demo">
        {t('site.nav.skip')}
      </a>
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" aria-label="DuoScore">
            <img className="brand-mark" src="/favicon-48.png" alt="" width={34} height={34} />
            <span className="brand-name">DuoScore</span>
            <span className="brand-version">v{__DUOSCORE_VERSION__}</span>
          </a>
          <nav className="nav-links" aria-label="Primary">
            <a href="#features">{t('site.nav.features')}</a>
            <a href="#demo">{t('site.nav.demo')}</a>
            <a href="#packages">{t('site.nav.architecture')}</a>
            <a href={MARKETPLACE_URL}>{t('site.nav.plugins')}</a>
            <a href={DOCS_URL}>{t('site.nav.docs')}</a>
            <a href={NPM_URL} target="_blank" rel="noreferrer">
              {t('site.nav.npm')}
            </a>
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="pill-btn"
              onClick={toggleLanguage}
              aria-label={t('site.nav.switchLang')}
              title={t('site.nav.switchLang')}
            >
              {lang === 'en' ? '中文' : 'EN'}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={t('site.nav.switchTheme')}
              title={t('site.nav.switchTheme')}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <a
              className="icon-btn github-link"
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              aria-label={t('site.nav.github')}
              title={t('site.nav.github')}
            >
              <GitHubIcon />
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-grain" aria-hidden="true" />
          <span className="hero-clef" aria-hidden="true">
            𝄞
          </span>
          <div className="hero-ornament" aria-hidden="true">
            <span>3</span>
            <span>3</span>
            <span>4</span>
            <span>5</span>
          </div>
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">
                <span className="eyebrow-line" aria-hidden="true" />
                {t('site.hero.eyebrow')}
              </p>
              <h1 className="hero-title">
                <span>{t('site.hero.title.line1')}</span>
                <span className="hero-title-accent">{t('site.hero.title.line2')}</span>
              </h1>
              <p className="hero-lead">{t('site.hero.lead')}</p>
              <div className="hero-actions">
                <a className="btn btn-primary" href="#demo">
                  {t('site.hero.cta.demo')}
                  <ArrowIcon />
                </a>
                <a className="btn btn-ghost" href={DOCS_URL}>
                  {t('site.hero.cta.docs')}
                </a>
              </div>
              <ul className="hero-meta" aria-label="Highlights">
                <li>{t('site.hero.meta.license')}</li>
                <li className="hero-meta-warn">{t('site.hero.meta.noClaude')}</li>
                <li>{t('site.hero.meta.deps')}</li>
                <li>{t('site.hero.meta.cdn')}</li>
              </ul>
            </div>

            <aside className="specimen" aria-label={t('site.specimen.title')}>
              <div className="specimen-stamp" aria-hidden="true">
                <span>NO</span>
                <small>CLAUDE</small>
              </div>
              <div className="specimen-head">
                <span className="specimen-kicker">{t('site.specimen.kicker')}</span>
                <span className="specimen-head-title">{t('site.specimen.title')}</span>
              </div>
              <div className="specimen-card">
                <div className="specimen-card-head">
                  <span className="specimen-label">{t('site.specimen.staff')}</span>
                  <code>view: 'staff'</code>
                </div>
                <div
                  className="specimen-art"
                  // Rendered by @duoscore/render, the same pure function used by the editor.
                  dangerouslySetInnerHTML={{ __html: staffSvg }}
                />
              </div>
              <div className="specimen-card">
                <div className="specimen-card-head">
                  <span className="specimen-label">{t('site.specimen.jianpu')}</span>
                  <code>view: 'jianpu'</code>
                </div>
                <div className="specimen-art" dangerouslySetInnerHTML={{ __html: jianpuSvg }} />
              </div>
              <p className="specimen-caption">{t('site.specimen.caption')}</p>
            </aside>
          </div>
        </section>

        <section className="section demo-section" id="demo">
          <div className="container">
            <div className="section-head" data-reveal>
              <p className="eyebrow">
                <span className="eyebrow-line" aria-hidden="true" />
                {t('site.demo.eyebrow')}
              </p>
              <h2 className="section-title">{t('site.demo.title')}</h2>
              <p className="section-lead">{t('site.demo.lead')}</p>
            </div>
            <DemoEditor
              t={t}
              onEditorReady={(editor) => {
                editorRef.current = editor;
              }}
              onEditorDestroy={() => {
                editorRef.current = null;
              }}
              onLanguageChange={handleEditorLanguageChange}
              onThemeChange={handleEditorThemeChange}
            />
          </div>
        </section>

        <section className="section features-section" id="features">
          <div className="container">
            <div className="section-head" data-reveal>
              <p className="eyebrow">
                <span className="eyebrow-line" aria-hidden="true" />
                {t('site.features.eyebrow')}
              </p>
              <h2 className="section-title">{t('site.features.title')}</h2>
              <p className="section-lead">{t('site.features.lead')}</p>
            </div>
            <div className="feature-grid">
              {FEATURE_CARDS.map((card, index) => (
                <article
                  key={card.id}
                  className={`feature-card ${card.span}`}
                  data-reveal
                  style={{ animationDelay: `${(index % 4) * 60}ms` }}
                >
                  <div className="feature-card-top">
                    <span className="feature-icon">
                      <FeatureIcon id={card.id} />
                    </span>
                    <span className="feature-index">{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="feature-title">{t(`site.feature.${card.id}.title`)}</h3>
                  <p className="feature-body">{t(`site.feature.${card.id}.body`)}</p>
                  {card.id === 'plugins' && (
                    <a className="feature-link" href={MARKETPLACE_URL}>
                      {t('site.feature.plugins.cta')}
                      <ArrowIcon />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section start-section" id="start">
          <div className="container">
            <div className="section-head" data-reveal>
              <p className="eyebrow">
                <span className="eyebrow-line" aria-hidden="true" />
                {t('site.start.eyebrow')}
              </p>
              <h2 className="section-title">{t('site.start.title')}</h2>
            </div>
            <div className="code-grid">
              <div className="code-panel" data-reveal>
                <div className="code-panel-head">
                  <span className="code-panel-label">
                    <span className="code-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    {t('site.start.npm')}
                  </span>
                  <CopyButton text={NPM_SNIPPET} label={t('site.start.copy')} copiedLabel={t('site.start.copied')} />
                </div>
                <CodeBlock code={NPM_SNIPPET} />
                <p className="code-note">{t('site.start.npmNote')}</p>
              </div>
              <div className="code-panel" data-reveal style={{ animationDelay: '80ms' }}>
                <div className="code-panel-head">
                  <span className="code-panel-label">
                    <span className="code-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    {t('site.start.script')}
                  </span>
                  <CopyButton text={SCRIPT_SNIPPET} label={t('site.start.copy')} copiedLabel={t('site.start.copied')} />
                </div>
                <CodeBlock code={SCRIPT_SNIPPET} />
                <p className="code-note">{t('site.start.scriptNote')}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section packages-section" id="packages">
          <div className="container">
            <div className="section-head" data-reveal>
              <p className="eyebrow">
                <span className="eyebrow-line" aria-hidden="true" />
                {t('site.arch.eyebrow')}
              </p>
              <h2 className="section-title">{t('site.arch.title')}</h2>
              <p className="section-lead">{t('site.arch.lead')}</p>
            </div>
            <ol className="package-list">
              {PACKAGE_KEYS.map((pkg, index) => (
                <li
                  key={pkg.name}
                  className="package-row"
                  data-reveal
                  style={{ animationDelay: `${Math.min(index, 5) * 40}ms` }}
                >
                  <span className="package-index">0{index + 1}</span>
                  <code className="package-name">{pkg.name}</code>
                  <span className="package-desc">{t(`site.pkg.${pkg.key}`)}</span>
                  <span className="package-tag">ESM · CJS · d.ts</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-cta" data-reveal>
            <div className="footer-cta-copy">
              <span className="eyebrow">
                <span className="eyebrow-line" aria-hidden="true" />
                {t('site.footer.ctaEyebrow')}
              </span>
              <h2 className="footer-cta-title">{t('site.footer.ctaTitle')}</h2>
              <p className="footer-cta-text">{t('site.footer.ctaText')}</p>
            </div>
            <div className="footer-cta-actions">
              <a className="btn btn-primary" href="#demo">
                {t('site.hero.cta.demo')}
                <ArrowIcon />
              </a>
              <a className="btn btn-ghost" href={DOCS_URL}>
                {t('site.footer.docs')}
              </a>
            </div>
          </div>
        </div>
        <div className="container footer-main">
          <div className="footer-brand">
            <img className="brand-mark" src="/favicon-48.png" alt="" width={42} height={42} />
            <p className="footer-tagline">{t('site.footer.tagline')}</p>
          </div>
          <nav className="footer-links" aria-label="Footer">
            <a href={LIVE_URL} target="_blank" rel="noreferrer">
              {t('site.footer.live')}
            </a>
            <a href={DOCS_URL}>{t('site.footer.docs')}</a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              {t('site.footer.github')}
            </a>
            <a href={NPM_URL} target="_blank" rel="noreferrer">
              {t('site.footer.npm')}
            </a>
            <span className="footer-license">{t('site.footer.license')}</span>
          </nav>
        </div>
        <div className="container footer-bottom">
          <span>{t('site.footer.built')}</span>
          <span>© 2026 DuoScore · MITNC-1.0</span>
        </div>
      </footer>
    </>
  );
}
