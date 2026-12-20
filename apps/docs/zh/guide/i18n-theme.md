# 国际化与主题

DuoScore 内置英语与简体中文，默认**英语**，并根据浏览器语言自动检测；语言与主题选择都会写入 `localStorage` 记忆。

## 语言解析顺序

`resolveLanguage(setting)`：

1. 实例显式配置：`lang: 'en'` 或 `'zh'`（强制，工具栏隐藏语言切换按钮）；
2. `lang: 'auto'`（默认）：优先读取 `localStorage` 键 `duoscore.lang` 中的手动选择；
3. `navigator.language` / `navigator.languages`（`zh-*` → `zh`，其余 → `en`）；
4. 回退 `en`。

在 `auto` 模式下点击工具栏语言按钮会写入 `duoscore.lang`，并重新渲染工具栏、提示与 ARIA 文案，同时派发 `languageChange`。

## 视图偏好

`resolveView(setting)` 决定首次打开的记谱视图：

1. 显式配置 `view: 'jianpu'` 或 `view: 'staff'` 强制该实例使用指定视图；
2. `view: 'auto'`（默认）读取 `localStorage` 中保存的 `duoscore.view`；
3. 没有保存记录时默认为**五线谱**。

用户点击工具栏的“简谱 / 五线谱”切换按钮会写入 `duoscore.view`，因此选中简谱后下次访问直接显示简谱。导出工具：`VIEW_STORAGE_KEY`、`DEFAULT_VIEW`（`'staff'`）、`getStoredView()`、`setStoredView(view)`、`normalizeViewMode()`、`normalizeViewSetting()`、`resolveView()`。

### 翻译函数

```ts
import { createTranslator, resolveLanguage } from '@duoscore/editor';

const translator = createTranslator(resolveLanguage('auto'));
translator.t('toolbar.play'); // "Play" 或 "播放"
translator.t('status.loop', { start: 3, end: 9 });
```

实现是纯 TypeScript 小函数，不依赖任何 i18n 库。权威 key 集合在 `packages/editor/src/i18n/en.json`，`zh.json` 覆盖对应翻译，缺失 key 回退英文。

### 扩展语言

```ts
createEditor({
  container,
  lang: 'ja',
  catalogs: {
    ja: {
      'toolbar.play': '再生',
      'toolbar.pause': '一時停止',
      // 未提供的 key 回退 en.json
    },
  },
});
```

key 使用点分命名空间（`toolbar.*`、`duration.*`、`status.*`、`hints.*`、`aria.*`），后续新增 key 不会破坏不完整的语言包。仓库贡献流程见[语言包与主题贡献](../contributing/i18n)。

## 主题解析顺序

`resolveTheme(setting)`：

1. 显式 `theme: 'light' | 'dark'` 强制主题并隐藏工具栏切换按钮；
2. `theme: 'auto'`（默认）：`localStorage` 键 `duoscore.theme` 的手动选择，否则读取 `prefers-color-scheme`。

编辑器会在 `.ds-root` 上写入 `data-duoscore-theme="light|dark"` 与 `color-scheme`；在 `auto` 且无手动覆盖时会监听系统主题变化。工具栏切换会写入 `duoscore.theme` 并派发 `themeChange`。

## CSS 自定义属性

编辑器 UI 与 SVG 中的全部颜色都来自 CSS 自定义属性。各主题有内置默认值，宿主设置的 `--duoscore-*` 变量优先：

```css
my-widget {
  --duoscore-bg: #0b1020;
  --duoscore-fg: #f5f7ff;
  --duoscore-accent: #6366f1;
  --duoscore-accent-hover: #4f46e5;
  --duoscore-accent-soft: #1e1b4b;
  --duoscore-accent-contrast: #ffffff;
  --duoscore-selection: #312e81;
  --duoscore-playhead: #fbbf24;
  --duoscore-playhead-soft: #422006;
}
```

自定义属性可以穿透 Shadow DOM，因此 `<duoscore-editor>` 使用默认 Shadow DOM 时也能直接覆盖品牌色。

### Token 列表

| 变量                                                                                                      | 用途                     |
| --------------------------------------------------------------------------------------------------------- | ------------------------ |
| `--duoscore-bg` / `--duoscore-fg` / `--duoscore-fg-soft` / `--duoscore-muted`                             | 背景与文字层级           |
| `--duoscore-surface` / `--duoscore-surface-2` / `--duoscore-border`                                       | 工具栏、提示、卡片、边框 |
| `--duoscore-accent` / `--duoscore-accent-hover` / `--duoscore-accent-soft` / `--duoscore-accent-contrast` | 品牌/主操作与激活态      |
| `--duoscore-selection`                                                                                    | 框选与当前音符背景       |
| `--duoscore-playhead` / `--duoscore-playhead-soft`                                                        | 播放高亮                 |
| `--duoscore-focus`                                                                                        | 键盘焦点环               |
| `--duoscore-shadow`                                                                                       | 阴影                     |

`@duoscore/render` 导出 `LIGHT_TOKENS`、`DARK_TOKENS`、`DUOSCORE_THEME_CSS`（供在 `<html>` 上设置 `data-duoscore-theme` 的宿主页面使用）与 `themeFallbackCss()`（编辑器内部回退层）。落地页与本文档站使用同一套 token。

## SSR 与导出

- `render(score, view, options)` 返回自带 `<style>` 的 SVG 字符串，内含 `var(--duoscore-*)` 回退与 `prefers-color-scheme` 回退，脱离编辑器单独打开也能正确显示主题。
- 编辑器本身是浏览器端 API（`createEditor` 操作 DOM）；core、render、io 可在 Node / SSR 中使用。
