# Internationalization & themes

DuoScore ships English and Simplified Chinese, defaults to **English**, and auto-detects the visitor's browser language. Both language and theme choices are remembered in `localStorage`.

## Language resolution

`resolveLanguage(setting)` follows this order:

1. An explicit instance setting: `lang: 'en'` or `lang: 'zh'` (forced — the toolbar hides its language switch).
2. `lang: 'auto'` (default): a manual choice stored under `duoscore.lang`.
3. `navigator.language` / `navigator.languages` (any `zh-*` → `zh`, otherwise `en`).
4. Fallback `en`.

Switching the language from the toolbar in `auto` mode writes `duoscore.lang` and re-renders the toolbar, hints and ARIA labels in place. The editor emits `languageChange`.

## View preference

`resolveView(setting)` decides which notation view opens first:

1. An explicit `view: 'jianpu'` or `view: 'staff'` forces that view for the instance.
2. `view: 'auto'` (default) reads the visitor's saved choice from `localStorage` (`duoscore.view`).
3. With no saved choice the default is **staff notation**.

Clicking the 简谱 / 五线谱 (Jianpu / Staff) switch in the toolbar writes `duoscore.view`, so choosing jianpu means the next visit opens directly in jianpu. Helper exports: `VIEW_STORAGE_KEY`, `DEFAULT_VIEW` (`'staff'`), `getStoredView()`, `setStoredView(view)`, `normalizeViewMode()`, `normalizeViewSetting()`, `resolveView()`.

### Translators

```ts
import { createTranslator, resolveLanguage } from '@duoscore/editor';

const translator = createTranslator(resolveLanguage('auto'));
translator.t('toolbar.play'); // "Play" or "播放"
translator.t('status.loop', { start: 3, end: 9 });
```

The implementation is a tiny pure TypeScript function — no i18n library. The authoritative key set lives in `packages/editor/src/i18n/en.json`; `zh.json` overrides translations and missing keys fall back to English.

### Adding or contributing a language

Pass additional catalogues via `catalogs`:

```ts
createEditor({
  container,
  lang: 'ja',
  catalogs: {
    ja: {
      'toolbar.play': '再生',
      'toolbar.pause': '一時停止',
      // missing keys fall back to en.json
    },
  },
});
```

`createTranslator(lang, catalogs)` merges built-in locales with supplied catalogues. Keys are dotted namespaces (`toolbar.*`, `duration.*`, `status.*`, `hints.*`, `aria.*`) so new keys added today keep working with older partial packs. See [Language Packs & Themes](../contributing/i18n) for repository contribution steps.

## Theme resolution

`resolveTheme(setting)`:

1. Explicit `theme: 'light' | 'dark'` forces the theme and hides the toolbar toggle.
2. `theme: 'auto'` (default): a manual choice stored under `duoscore.theme`, otherwise `prefers-color-scheme` via `matchMedia`.

The editor sets `data-duoscore-theme="light|dark"` on its `.ds-root` element, sets `color-scheme`, and listens for system preference changes while in `auto` mode without a manual override. Switching from the toolbar writes `duoscore.theme` and emits `themeChange`.

## CSS custom properties

All colours in the editor UI and in rendered SVG come from CSS custom properties. Defaults are provided per resolved theme, while any `--duoscore-*` variable set by the host wins:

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

Because custom properties inherit through Shadow DOM, brand overrides work even when `<duoscore-editor>` is used with its default Shadow DOM (`shadow` not set to `"false"`).

### Token list

| Variable                                                                                                  | Used for                                       |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `--duoscore-bg` / `--duoscore-fg` / `--duoscore-fg-soft` / `--duoscore-muted`                             | Background and text hierarchy                  |
| `--duoscore-surface` / `--duoscore-surface-2` / `--duoscore-border`                                       | Toolbar, hints, cards, borders                 |
| `--duoscore-accent` / `--duoscore-accent-hover` / `--duoscore-accent-soft` / `--duoscore-accent-contrast` | Brand/primary actions and active states        |
| `--duoscore-selection`                                                                                    | Drag-selected notes and active note background |
| `--duoscore-playhead` / `--duoscore-playhead-soft`                                                        | Playback cursor highlight                      |
| `--duoscore-focus`                                                                                        | Keyboard focus rings                           |
| `--duoscore-shadow`                                                                                       | Elevation shadows                              |

The tokens are exported from `@duoscore/render` as `LIGHT_TOKENS`, `DARK_TOKENS`, `DUOSCORE_THEME_CSS` (for host pages that set `data-duoscore-theme` on `<html>`) and `themeFallbackCss()` (the internal fallback layer used by the editor). The landing page and this documentation site both consume the same tokens.

## SSR & export

- `render(score, view, options)` returns an SVG string that embeds its own `<style>` with `var(--duoscore-*)` fallbacks and a `prefers-color-scheme` fallback, so exported SVGs render correctly outside the editor.
- Pass `theme` or explicit CSS variables when embedding those SVGs into a page whose theme is toggled manually.
- The editor itself is browser-only (`createEditor` touches the DOM); core, render and io are safe in Node for tests and server rendering.
