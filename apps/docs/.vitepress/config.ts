import { defineConfig } from 'vitepress';
import { fileURLToPath } from 'node:url';

const fromDocs = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const GITHUB_URL = 'https://github.com/winrabbit/duoscore';
const NPM_URL = 'https://www.npmjs.com/package/@duoscore/editor';
const LANDING_URL = process.env.VITE_LANDING_URL || 'https://duoscore.codists.space';

const enSidebar = [
  {
    text: 'Guide',
    items: [
      { text: 'Getting Started', link: '/guide/getting-started' },
      { text: 'AI Agents', link: '/guide/ai-agents' },
      { text: 'Architecture', link: '/guide/architecture' },
      { text: 'Data Model', link: '/guide/data-model' },
      { text: 'Extensions & Score.extensions', link: '/guide/extensions' },
      { text: 'i18n & Themes', link: '/guide/i18n-theme' },
    ],
  },
  {
    text: 'API Reference',
    items: [
      { text: '@duoscore/core', link: '/api/core' },
      { text: '@duoscore/render', link: '/api/render' },
      { text: '@duoscore/player', link: '/api/player' },
      { text: '@duoscore/editor', link: '/api/editor' },
      { text: '@duoscore/io', link: '/api/io' },
      { text: '@duoscore/embed', link: '/api/embed' },
    ],
  },
  {
    text: 'Integrations',
    items: [
      { text: 'React', link: '/integrations/react' },
      { text: 'Vue', link: '/integrations/vue' },
      { text: 'Vanilla JS / npm', link: '/integrations/vanilla' },
      { text: 'Web Component & CDN', link: '/integrations/web-component' },
      { text: 'iframe & postMessage', link: '/integrations/iframe' },
    ],
  },
  {
    text: 'Contributing',
    items: [{ text: 'Language Packs & Themes', link: '/contributing/i18n' }],
  },
];

const zhSidebar = [
  {
    text: '指南',
    items: [
      { text: '快速开始', link: '/zh/guide/getting-started' },
      { text: 'AI Agent 指南', link: '/zh/guide/ai-agents' },
      { text: '架构说明', link: '/zh/guide/architecture' },
      { text: '数据模型', link: '/zh/guide/data-model' },
      { text: '扩展机制与 Score.extensions', link: '/zh/guide/extensions' },
      { text: '国际化与主题', link: '/zh/guide/i18n-theme' },
    ],
  },
  {
    text: 'API 参考',
    items: [
      { text: '@duoscore/core', link: '/zh/api/core' },
      { text: '@duoscore/render', link: '/zh/api/render' },
      { text: '@duoscore/player', link: '/zh/api/player' },
      { text: '@duoscore/editor', link: '/zh/api/editor' },
      { text: '@duoscore/io', link: '/zh/api/io' },
      { text: '@duoscore/embed', link: '/zh/api/embed' },
    ],
  },
  {
    text: '集成指南',
    items: [
      { text: 'React', link: '/zh/integrations/react' },
      { text: 'Vue', link: '/zh/integrations/vue' },
      { text: '原生 JS / npm', link: '/zh/integrations/vanilla' },
      { text: 'Web Component 与 CDN', link: '/zh/integrations/web-component' },
      { text: 'iframe 与 postMessage', link: '/zh/integrations/iframe' },
    ],
  },
  {
    text: '参与贡献',
    items: [{ text: '语言包与主题贡献', link: '/zh/contributing/i18n' }],
  },
];

export default defineConfig({
  title: 'DuoScore',
  description:
    'Source-available dual-notation (jianpu + staff) score editor for the web. TypeScript, MITNC-1.0 (NO CLAUDE).',
  base: '/docs/',
  cleanUrls: true,
  lastUpdated: true,
  appearance: true,
  head: [
    [
      'script',
      {},
      `(function(){try{var t=localStorage.getItem('duoscore.theme');var dark=t==='dark'||(!t&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',!!dark);document.documentElement.setAttribute('data-duoscore-theme',dark?'dark':'light');localStorage.setItem('vitepress-theme-appearance',dark?'dark':'light');}catch(e){}})();`,
    ],
    ['link', { rel: 'icon', href: '/docs/favicon.ico', sizes: 'any' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/docs/favicon-16.png' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/docs/favicon-32.png' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/docs/favicon-48.png' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/docs/favicon-192.png' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '512x512', href: '/docs/favicon-512.png' }],
    ['link', { rel: 'apple-touch-icon', sizes: '180x180', href: '/docs/apple-touch-icon.png' }],
    ['link', { rel: 'manifest', href: '/docs/site.webmanifest' }],
    ['meta', { name: 'theme-color', content: '#fffdf8' }],
    ['meta', { property: 'og:title', content: 'DuoScore Documentation' }],
    [
      'meta',
      {
        property: 'og:description',
        content: 'Dual-notation score editor library: jianpu + staff, playback, loop practice, embeddable.',
      },
    ],
  ],
  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      title: 'DuoScore',
      description: 'Source-available dual-notation score editor for the web.',
      themeConfig: {
        logo: '/favicon-192.png',
        nav: [
          { text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
          { text: 'API', link: '/api/editor', activeMatch: '/api/' },
          { text: 'Integrations', link: '/integrations/web-component', activeMatch: '/integrations/' },
          { text: 'Live demo', link: LANDING_URL },
          { text: 'npm', link: NPM_URL },
        ],
        sidebar: enSidebar,
        outline: { level: [2, 3], label: 'On this page' },
        docFooter: { prev: 'Previous', next: 'Next' },
        langMenuLabel: 'Change language',
        returnToTopLabel: 'Back to top',
        sidebarMenuLabel: 'Menu',
        darkModeSwitchLabel: 'Appearance',
        lightModeSwitchTitle: 'Switch to light theme',
        darkModeSwitchTitle: 'Switch to dark theme',
        socialLinks: [{ icon: 'github', link: GITHUB_URL }],
        footer: {
          message:
            'Released under the <a href="https://github.com/the-shop/mitnc" target="_blank" rel="noreferrer">MITNC-1.0 License (NO CLAUDE)</a>. · <a href="https://duoscore.codists.space" target="_blank" rel="noreferrer">duoscore.codists.space</a> · <a href="https://www.npmjs.com/package/@duoscore/editor" target="_blank" rel="noreferrer">npm · @duoscore/editor</a>',
          copyright: '© 2026 DuoScore contributors',
        },
      },
    },
    zh: {
      label: '简体中文',
      lang: 'zh-CN',
      title: 'DuoScore 文档',
      description: '源码可用双谱（简谱 + 五线谱）乐谱编辑器，TypeScript 实现，MITNC-1.0（NO CLAUDE）协议。',
      themeConfig: {
        logo: '/favicon-192.png',
        nav: [
          { text: '指南', link: '/zh/guide/getting-started', activeMatch: '/zh/guide/' },
          { text: 'API', link: '/zh/api/editor', activeMatch: '/zh/api/' },
          { text: '集成指南', link: '/zh/integrations/web-component', activeMatch: '/zh/integrations/' },
          { text: '在线体验', link: LANDING_URL },
          { text: 'npm', link: NPM_URL },
        ],
        sidebar: zhSidebar,
        outline: { level: [2, 3], label: '本页目录' },
        docFooter: { prev: '上一页', next: '下一页' },
        langMenuLabel: '切换语言',
        returnToTopLabel: '回到顶部',
        sidebarMenuLabel: '菜单',
        darkModeSwitchLabel: '外观',
        lightModeSwitchTitle: '切换到浅色主题',
        darkModeSwitchTitle: '切换到深色主题',
        socialLinks: [{ icon: 'github', link: GITHUB_URL }],
        footer: {
          message:
            '基于 <a href="https://github.com/the-shop/mitnc" target="_blank" rel="noreferrer">MITNC-1.0（NO CLAUDE）协议</a>发布。 · <a href="https://duoscore.codists.space" target="_blank" rel="noreferrer">duoscore.codists.space</a> · <a href="https://www.npmjs.com/package/@duoscore/editor" target="_blank" rel="noreferrer">npm · @duoscore/editor</a>',
          copyright: '© 2026 DuoScore 贡献者',
        },
      },
    },
  },
  vite: {
    resolve: {
      alias: {
        '@duoscore/core': fromDocs('../../../packages/core/src/index.ts'),
        '@duoscore/render': fromDocs('../../../packages/render/src/index.ts'),
        '@duoscore/player': fromDocs('../../../packages/player/src/index.ts'),
        '@duoscore/editor': fromDocs('../../../packages/editor/src/index.ts'),
        '@duoscore/io': fromDocs('../../../packages/io/src/index.ts'),
      },
    },
  },
});
