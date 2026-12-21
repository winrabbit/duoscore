import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createDemoScore } from '@duoscore/core';
import {
  LANG_STORAGE_KEY,
  THEME_STORAGE_KEY,
  createEditor,
  getStoredLanguage,
  getStoredTheme,
  resolveLanguage,
  resolveTheme,
  setStoredLanguage,
  setStoredTheme,
  watchSystemTheme,
  type DuoScoreEditor,
} from '@duoscore/editor';
import { createPluginManager, type LoadedPlugin, type PluginManager, type PluginManifest } from '@duoscore/plugins';

const MAIN_SITE = 'https://duoscore.codists.space';
const DOCS_URL = 'https://duoscore.codists.space/docs/guide/extensions';
const GITHUB_URL = 'https://github.com/winrabbit/duoscore';

type Lang = 'zh' | 'en';
type Theme = 'light' | 'dark';

const COPY = {
  zh: {
    brand: 'DuoScore 插件市场',
    navMarket: '市场',
    navDemo: '在线试用',
    navDocs: '扩展文档',
    navMain: '主站',
    navGithub: 'GitHub',
    switchLang: 'Switch to English',
    switchTheme: '切换深浅主题',
    heroEyebrow: 'OFFICIAL PLUGIN MARKETPLACE',
    heroTitle: '为 DuoScore 扩展更多记谱能力。',
    heroLead:
      '安装官方审核的插件，为编辑器添加装饰音、演奏法、力度速度、反复结构、多声部等高级记谱能力。插件以独立包分发，按需加载，基础编辑器保持轻量。',
    statOfficial: '官方审核',
    statApi: 'Extension API v1',
    statFree: '免费插件即装即用',
    searchPlaceholder: '搜索插件名称、标签…',
    pluginsTitle: '插件',
    pluginsLead: '当前为官方精选插件；更多插件正在开发中。',
    loading: '正在加载插件索引…',
    registryError: '插件索引加载失败：',
    empty: '没有找到匹配的插件。',
    install: '安装并试用',
    installing: '安装中…',
    uninstall: '卸载',
    installed: '已安装',
    free: '免费',
    official: '官方',
    version: '版本',
    license: '协议',
    compatibility: '兼容',
    capabilities: '能力',
    openDocs: '查看扩展文档',
    demoEyebrow: 'LIVE DEMO',
    demoTitle: '在编辑器中试用插件',
    demoLead:
      '点击上方“安装并试用”后，插件会立即加载到下面的编辑器。选中音符或拖动选择一段，通过工具栏中的插件按钮打开面板；切换五线谱 / 简谱查看两种记谱效果，点击播放即可听到插件记号自动生效。',
    demoNotInstalled: '尚未安装插件：点击“安装并试用”后即可体验。',
    demoInstalled: '插件已加载：试试添加断奏、重音、颤音或连音线，再点击播放聆听插件演奏效果。',
    roadmapTitle: '路线图',
    roadmapLead: '后续官方插件将覆盖更多记谱领域。',
    roadmap: [
      { title: '力度与速度记号', body: '强弱、渐强渐弱、速度变化与 rit. / accel.' },
      { title: '反复与曲式结构', body: '反复线、房子、D.C. / D.S.、Segno、Coda' },
      { title: '连音与特殊节奏', body: '三连音、五连音、连音括号与比例时值' },
      { title: '和声与多声部', body: '和弦符号、叠置和弦、多声部与多谱表' },
    ],
    planned: '规划中',
    footer: 'DuoScore 插件市场 · 基础编辑器采用 MITNC-1.0（NO CLAUDE）协议',
    errorPrefix: '操作失败：',
  },
  en: {
    brand: 'DuoScore Plugins',
    navMarket: 'Marketplace',
    navDemo: 'Live demo',
    navDocs: 'Extension docs',
    navMain: 'Main site',
    navGithub: 'GitHub',
    switchLang: '切换为中文',
    switchTheme: 'Toggle color theme',
    heroEyebrow: 'OFFICIAL PLUGIN MARKETPLACE',
    heroTitle: 'Extend DuoScore with more notation power.',
    heroLead:
      'Install officially reviewed plugins for ornaments, articulations, dynamics, repeats, tuplets, harmony and multi-voice notation. Plugins ship as separate packages and load on demand, keeping the base editor light.',
    statOfficial: 'Official review',
    statApi: 'Extension API v1',
    statFree: 'Free plugins, instant install',
    searchPlaceholder: 'Search plugins by name or tag…',
    pluginsTitle: 'Plugins',
    pluginsLead: 'Official curated plugins today; more are on the roadmap.',
    loading: 'Loading plugin registry…',
    registryError: 'Failed to load plugin registry: ',
    empty: 'No matching plugins found.',
    install: 'Install & try',
    installing: 'Installing…',
    uninstall: 'Uninstall',
    installed: 'Installed',
    free: 'Free',
    official: 'Official',
    version: 'Version',
    license: 'License',
    compatibility: 'Compatibility',
    capabilities: 'Capabilities',
    openDocs: 'Read extension docs',
    demoEyebrow: 'LIVE DEMO',
    demoTitle: 'Try the plugin in the editor',
    demoLead:
      'Click “Install & try” above to load the plugin into the editor below. Select a note or drag across notes, then open the plugin panel from the toolbar; switch between Staff and Jianpu to see both notations, and press Play to hear plugin marks performed.',
    demoNotInstalled: 'No plugin installed yet — click “Install & try” to enable it.',
    demoInstalled:
      'Plugin loaded: try adding staccato, accents, trills or a slur, then press Play to hear the plugin performance.',
    roadmapTitle: 'Roadmap',
    roadmapLead: 'Upcoming official plugins cover more notation areas.',
    roadmap: [
      { title: 'Dynamics & Tempo', body: 'Dynamics, hairpins, tempo changes, rit. / accel.' },
      { title: 'Repeats & Form', body: 'Repeat barlines, endings, D.C. / D.S., Segno, Coda' },
      { title: 'Tuplets & Rhythm', body: 'Triplets, quintuplets, brackets and time ratios' },
      { title: 'Harmony & Multi-voice', body: 'Chord symbols, chord stacks, multiple voices and staves' },
    ],
    planned: 'Planned',
    footer: 'DuoScore Plugin Marketplace · Base editor under MITNC-1.0 (NO CLAUDE)',
    errorPrefix: 'Action failed: ',
  },
} as const;

function initialLang(): Lang {
  return resolveLanguage('auto') === 'zh' ? 'zh' : 'en';
}

function initialTheme(): Theme {
  return resolveTheme('auto');
}

function localizedName(plugin: PluginManifest, lang: Lang): string {
  return plugin.locales?.[lang]?.name ?? plugin.name;
}

function localizedDescription(plugin: PluginManifest, lang: Lang): string {
  return plugin.locales?.[lang]?.description ?? plugin.description ?? '';
}

function registryUrl(): string {
  return new URL('./plugins/registry.json', document.baseURI).toString();
}

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [plugins, setPlugins] = useState<PluginManifest[]>([]);
  const [query, setQuery] = useState('');
  const [registryLoading, setRegistryLoading] = useState(true);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [installed, setInstalled] = useState<string[]>([]);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<DuoScoreEditor | null>(null);
  const managerRef = useRef<PluginManager | null>(null);
  const langRef = useRef(lang);
  const themeRef = useRef(theme);
  langRef.current = lang;
  themeRef.current = theme;
  const copy = COPY[lang];

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = lang === 'zh' ? 'DuoScore 插件市场' : 'DuoScore Plugin Marketplace';
    editorRef.current?.setLanguage(lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-duoscore-theme', theme);
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#171411' : '#fffdf8');
    editorRef.current?.setTheme(theme);
  }, [theme]);

  // Keep language and theme in sync with the main site (shared localStorage keys + system defaults).
  useEffect(() => {
    const applyStoredPreferences = (): void => {
      setLang(resolveLanguage('auto') === 'zh' ? 'zh' : 'en');
      setTheme(resolveTheme('auto'));
    };
    const onStorage = (event: StorageEvent): void => {
      if (event.key === null || event.key === LANG_STORAGE_KEY || event.key === THEME_STORAGE_KEY) {
        applyStoredPreferences();
      }
    };
    const unwatchTheme = watchSystemTheme((systemTheme) => {
      if (!getStoredTheme()) setTheme(systemTheme);
    });
    const onLanguageChange = (): void => {
      if (getStoredLanguage()) return;
      setLang(resolveLanguage('auto') === 'zh' ? 'zh' : 'en');
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('languagechange', onLanguageChange);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('languagechange', onLanguageChange);
      unwatchTheme();
    };
  }, []);

  const toggleLanguage = (): void => {
    const next: Lang = lang === 'zh' ? 'en' : 'zh';
    setStoredLanguage(next);
    setLang(next);
    editorRef.current?.setLanguage(next);
  };

  const toggleTheme = (): void => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setStoredTheme(next);
    setTheme(next);
    editorRef.current?.setTheme(next);
  };

  useEffect(() => {
    const container = editorContainerRef.current;
    if (!container) return;
    const editor = createEditor({
      container,
      score: createDemoScore(),
      view: 'staff',
      lang: langRef.current,
      theme: themeRef.current,
      inputSound: false,
    });
    editor.setSelection({ trackIndex: 0, start: 0, end: 4 });
    editorRef.current = editor;

    const manager = createPluginManager({
      editor,
      registryUrl: registryUrl(),
      storage: window.localStorage,
      editorVersion: '0.3.4',
      onError: (error) => {
        console.warn('[duoscore marketplace]', error);
      },
    });
    managerRef.current = manager;

    let cancelled = false;
    (async () => {
      try {
        const registry = await manager.fetchRegistry();
        if (cancelled) return;
        setPlugins(registry.plugins);
        const restored: LoadedPlugin[] = await manager.restoreInstalled();
        if (cancelled) return;
        setInstalled(restored.map((item) => item.manifest.id));
      } catch (error) {
        if (cancelled) return;
        setRegistryError(error instanceof Error ? error.message : String(error));
      } finally {
        if (!cancelled) setRegistryLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      manager.destroy();
      editor.destroy();
      managerRef.current = null;
      editorRef.current = null;
    };
  }, []);

  const install = useCallback(
    async (manifest: PluginManifest) => {
      const manager = managerRef.current;
      if (!manager) return;
      setInstallingId(manifest.id);
      setActionError(null);
      try {
        await manager.install(manifest);
        setInstalled(manager.getLoadedPlugins().map((item) => item.manifest.id));
        document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (error) {
        setActionError(`${copy.errorPrefix}${error instanceof Error ? error.message : String(error)}`);
      } finally {
        setInstallingId(null);
      }
    },
    [copy.errorPrefix],
  );

  const uninstall = useCallback(
    async (manifest: PluginManifest) => {
      const manager = managerRef.current;
      if (!manager) return;
      setActionError(null);
      try {
        await manager.uninstall(manifest.id);
        setInstalled(manager.getLoadedPlugins().map((item) => item.manifest.id));
      } catch (error) {
        setActionError(`${copy.errorPrefix}${error instanceof Error ? error.message : String(error)}`);
      }
    },
    [copy.errorPrefix],
  );

  const visiblePlugins = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return plugins;
    return plugins.filter((plugin) => {
      const haystack = [
        plugin.name,
        plugin.id,
        plugin.description ?? '',
        ...(plugin.tags ?? []),
        ...Object.values(plugin.locales ?? {}).flatMap((text) => [text.name ?? '', text.description ?? '']),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(keyword);
    });
  }, [plugins, query]);

  const anyInstalled = installed.length > 0;

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" aria-label={copy.brand}>
            <img className="brand-mark" src="./favicon-48.png" alt="" width={32} height={32} />
            <span className="brand-name">{copy.brand}</span>
          </a>
          <nav className="nav-links" aria-label="Primary">
            <a href="#plugins">{copy.navMarket}</a>
            <a href="#demo">{copy.navDemo}</a>
            <a href={DOCS_URL} target="_blank" rel="noreferrer">
              {copy.navDocs}
            </a>
            <a href={MAIN_SITE} target="_blank" rel="noreferrer">
              {copy.navMain}
            </a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              {copy.navGithub}
            </a>
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="pill-btn"
              onClick={toggleLanguage}
              aria-label={copy.switchLang}
              title={copy.switchLang}
            >
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={copy.switchTheme}
              title={copy.switchTheme}
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="container">
            <p className="eyebrow">{copy.heroEyebrow}</p>
            <h1 className="hero-title">{copy.heroTitle}</h1>
            <p className="hero-lead">{copy.heroLead}</p>
            <ul className="hero-stats">
              <li>{copy.statOfficial}</li>
              <li>{copy.statApi}</li>
              <li>{copy.statFree}</li>
            </ul>
          </div>
        </section>

        <section className="section" id="plugins">
          <div className="container">
            <div className="section-head">
              <div>
                <h2 className="section-title">{copy.pluginsTitle}</h2>
                <p className="section-lead">{copy.pluginsLead}</p>
              </div>
              <input
                className="search-input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
              />
            </div>

            {registryLoading && <p className="notice">{copy.loading}</p>}
            {registryError && (
              <p className="notice notice-error">
                {copy.registryError}
                {registryError}
              </p>
            )}
            {actionError && <p className="notice notice-error">{actionError}</p>}
            {!registryLoading && !registryError && visiblePlugins.length === 0 && (
              <p className="notice">{copy.empty}</p>
            )}

            <div className="plugin-grid">
              {visiblePlugins.map((plugin) => {
                const isInstalled = installed.includes(plugin.id);
                const isInstalling = installingId === plugin.id;
                return (
                  <article className="plugin-card" key={plugin.id} data-plugin-id={plugin.id}>
                    <div className="plugin-card-head">
                      <span className="plugin-icon" aria-hidden="true">
                        {plugin.icon ?? '🧩'}
                      </span>
                      <div className="plugin-title-wrap">
                        <div className="plugin-title-line">
                          <h3>{localizedName(plugin, lang)}</h3>
                          {plugin.official && <span className="badge badge-official">{copy.official}</span>}
                          {isInstalled && <span className="badge badge-installed">{copy.installed}</span>}
                        </div>
                        <div className="plugin-meta">
                          {plugin.author && <span>{plugin.author}</span>}
                          <span>
                            {copy.version} {plugin.version}
                          </span>
                          {plugin.license && (
                            <span>
                              {copy.license} {plugin.license}
                            </span>
                          )}
                          {plugin.price?.type !== 'paid' && plugin.price?.type !== 'subscription' && (
                            <span className="badge badge-free">{copy.free}</span>
                          )}
                        </div>
                      </div>
                      <div className="plugin-actions">
                        {isInstalled ? (
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => void uninstall(plugin)}
                            disabled={installingId !== null}
                          >
                            {copy.uninstall}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => void install(plugin)}
                            disabled={installingId !== null || plugin.status === 'coming-soon'}
                          >
                            {isInstalling ? copy.installing : copy.install}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="plugin-description">{localizedDescription(plugin, lang)}</p>
                    <div className="plugin-details">
                      {plugin.tags && plugin.tags.length > 0 && (
                        <div className="plugin-tags">
                          {plugin.tags.map((tag) => (
                            <span className="tag" key={tag}>
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {plugin.capabilities && plugin.capabilities.length > 0 && (
                        <div className="plugin-capabilities">
                          <span className="plugin-meta-label">{copy.capabilities}:</span>{' '}
                          {plugin.capabilities.join(' · ')}
                        </div>
                      )}
                      {plugin.compatibility?.editor && (
                        <div className="plugin-capabilities">
                          <span className="plugin-meta-label">{copy.compatibility}:</span> editor{' '}
                          {plugin.compatibility.editor}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="section demo-section" id="demo">
          <div className="container">
            <div className="section-head">
              <div>
                <p className="eyebrow">{copy.demoEyebrow}</p>
                <h2 className="section-title">{copy.demoTitle}</h2>
                <p className="section-lead">{copy.demoLead}</p>
              </div>
            </div>
            <p className={`demo-status${anyInstalled ? ' is-installed' : ''}`}>
              {anyInstalled ? copy.demoInstalled : copy.demoNotInstalled}
            </p>
            <div className="demo-shell">
              <div ref={editorContainerRef} className="demo-editor" />
            </div>
          </div>
        </section>

        <section className="section roadmap-section">
          <div className="container">
            <div className="section-head">
              <div>
                <h2 className="section-title">{copy.roadmapTitle}</h2>
                <p className="section-lead">{copy.roadmapLead}</p>
              </div>
            </div>
            <div className="roadmap-grid">
              {copy.roadmap.map((item) => (
                <article className="roadmap-card" key={item.title}>
                  <span className="badge badge-planned">{copy.planned}</span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>{copy.footer}</span>
          <a href={DOCS_URL} target="_blank" rel="noreferrer">
            {copy.openDocs}
          </a>
        </div>
      </footer>
    </>
  );
}
