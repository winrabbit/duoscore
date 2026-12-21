# DuoScore

**One score. Two notations.** A source-available TypeScript score editor for the web with native **jianpu (numbered notation)** and **staff notation** views over a single data model — keyboard-first editing with grace notes and sharp accidentals, audio-clock playback with external audio sync, drag-to-loop practice, six-format import/export, watermarks, read-only mode, and a one-script embeddable Web Component.

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc) [![NO CLAUDE](https://img.shields.io/badge/NO-CLAUDE-b91c1c)](https://github.com/the-shop/mitnc) [![npm](https://img.shields.io/npm/v/@duoscore/editor?label=npm)](https://www.npmjs.com/package/@duoscore/editor)

**Live demo:** [duoscore.codists.space](https://duoscore.codists.space) · **npm:** [`@duoscore/editor`](https://www.npmjs.com/package/@duoscore/editor) · **GitHub:** [winrabbit/duoscore](https://github.com/winrabbit/duoscore)

[![DuoScore editor screenshot — Midu Mountain Song in jianpu view with grace notes and toolbar controls](./docs/assets/editor-demo.png)](https://duoscore.codists.space)

[简体中文](./README.zh-CN.md) · [Documentation](./apps/docs) · [Live demo source](./apps/landing) · [npm org](https://www.npmjs.com/org/duoscore)

## Why DuoScore?

- **Single data model** — staff and jianpu are two pure SVG views of the same `Score`, sharing a printed-style header, title/author, continuous selection bands and remembered view preference. Transposition, cursor movement and section looping stay in sync across views.
- **Zero-drift playback & external sync** — note events are scheduled against `AudioContext.currentTime` with a 200 ms lookahead; the highlight cursor reads the same clock. Bind an `<audio>` / `<video>` element with `attachAudioElement()` or drive playback from any instrument clock with `setExternalPlayhead()`, with automatic scroll-follow.
- **Loop practice** — drag across notes (or double-click a measure) to loop a phrase, with tied notes included whole, non-contiguous multi-select support and 0.5×–2× speed.
- **Dual input methods** — **Jianpu** input uses digits 1–7 in the current key; **Staff** input uses letter names `C D E F G A B` (C4 = 60). The toolbar **Input / 输入法** selector (or `inputMethod` API) defaults to Auto following the active view and can be overridden/persisted. Both support rests, dots, ties, octaves, durations, grace notes with a 1–7 degree selector, `#` sharp accidentals (♯), inline title/author editing, per-note lyrics, Shift/Ctrl multi-select copy/paste and full undo/redo. Note-entry preview sounds are on by default and can be muted with the toolbar **Sound / 音效** button (`inputSound: false`). The toolbar **Zoom / 缩放** control scales the score surface from 50% to 200% (with −/+ buttons and Ctrl/⌘ +/−/0 shortcuts) and remembers the choice.
- **Import & export six formats** — import JSON, MusicXML and MIDI from the toolbar or `importFile()`; export JSON, MusicXML, MIDI, SVG, PNG and PDF (with optional watermark) from the editor, Web Component or React ref.
- **Embed anywhere, API-controlled** — copy the `dist` CDN bundle (all runtime code in one minified file), use `<duoscore-editor>` with Shadow DOM isolation, install from npm with React/Vue/vanilla JS, or bridge via iframe `postMessage`. Toggle import/export, theme/language, watermark and read-only mode through configuration attributes or runtime methods; disabling theme/language follows the OS color scheme or browser language.
- **Bilingual + themed by default** — English and Chinese with browser detection and `localStorage` memory; light/dark themes driven by CSS custom properties that hosts can override.
- **Open-core extension API & plugin marketplace** — namespaced `Score.extensions` / `Track.extensions` / `Note.extensions` preserve versioned JSON payloads, with render overlay hooks (`RenderExtension`, measure boxes), editor extensions (`EditorExtension` toolbar actions, panels, styles, reversible score updates) and playback transformers (`playback(events, context)`). Installed plugin marks play automatically — articulations (staccato/tenuto/accent/marcato), ornaments (trill/mordent/turn using the current key and accidentals), legato slurs, octave marks (`8va`/`8vb`/`15ma`/`15mb`), fermatas and tremolo — and MIDI export follows the same performance transform. Toggle with `performExtensions: false`, `setPerformExtensions()`, or the toolbar **Ext. playback** button. Plugins install at runtime through `@duoscore/plugins` (manifest validation, registry loading, SHA-256 verification, compatibility checks) on the official [plugin marketplace](https://duoscore.codists.space/marketplace/). Commercial Studio features can ship as separate packages under their own license. See [Extensions & `Score.extensions`](./apps/docs/guide/extensions.md).

## Quick start

### npm

```bash
pnpm add @duoscore/editor @duoscore/core
```

```ts
import { createEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const editor = createEditor({
  container: document.querySelector('#score')!,
  score: createDemoScore(),
  view: 'auto', // 'staff' | 'jianpu' | 'auto' (remembered)
  inputMethod: 'auto', // 'auto' follows view | 'jianpu' (1–7) | 'staff' (C D E F G A B)
  inputSound: true, // play a short preview tone while entering/repitching notes
  performExtensions: true, // apply plugin performance marks (ornaments, octave marks, fermata, tremolo)
  zoom: 1, // score zoom 0.5–2 (1 = 100%); toolbar controls persist to duoscore.zoom
  lang: 'auto', // auto | en | zh
  theme: 'auto', // auto | light | dark
  importEnabled: true,
  exportEnabled: true,
  themeEnabled: true, // false: always follow the system color scheme
  languageEnabled: true, // false: always follow the browser/system language
});

editor.on('change', (score) => localStorage.setItem('score', JSON.stringify(score)));
editor.setLoopRange(8, 16);
editor.attachAudioElement(audioEl); // optional: follow an external audio clock
editor.play();
```

Toolbar import/export and automation APIs: `await editor.importFile(file)` accepts `.json` / `.musicxml` / `.xml` / `.mid` / `.midi`; `editor.downloadScore('svg' | 'png' | 'pdf' | 'musicxml' | 'midi' | 'json')` triggers browser downloads with the current watermark; runtime toggles include `setImportEnabled()`, `setExportEnabled()`, `setThemeEnabled()`, `setLanguageEnabled()`, `setPerformExtensions()`, `setReadonly()`, `setWatermarkEnabled()` and `setFollowPlayback()`. `exportMIDI(score, { playbackTransformers })` applies the same orchestration headlessly.

### One script tag (CDN / Web Component)

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>

<duoscore-editor view="auto" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>
```

```js
const el = document.querySelector('duoscore-editor');
el.setLoopRange(8, 16);
el.play();
el.addEventListener('change', (e) => save(e.detail.score));
el.addEventListener('selectionChange', (e) => console.log(e.detail.selection));
```

Element attributes include `view`, `input-method`, `input-sound`, `perform-extensions`, `zoom`, `lang`, `theme`, `readonly`, `import-enabled`, `export-enabled`, `theme-enabled`, `language-enabled`, `watermark` and `watermark-enabled`; methods mirror the editor API (`importFile`, `exportSVG`, `exportPNG`, `exportPDF`, `setWatermark`, `setPerformExtensions`, `setZoom`, `setExternalPlayhead`, `attachAudioElement`, …).

### React

```tsx
import { DuoScore } from '@duoscore/react';
import { createDemoScore } from '@duoscore/core';

<DuoScore
  score={createDemoScore()}
  view="auto"
  lang="auto"
  theme="auto"
  importEnabled
  exportEnabled
  themeEnabled
  languageEnabled
/>;
```

See the [docs](./apps/docs) for Vue, vanilla JS, Web Component and iframe guides.

## AI agents

Coding agents can use DuoScore headlessly or drive the real browser editor. The canonical instruction sheet is [`AGENTS.md`](./AGENTS.md); full guide: [AI agents](./apps/docs/guide/ai-agents.md) ([中文](./apps/docs/zh/guide/ai-agents.md)).

- **Headless data & SVG**: use `@duoscore/core` (`createEmptyScore`, `createNote`, `validateScore`, `transposeScore`), `@duoscore/render` (`render`) and `@duoscore/io` (`exportJSON`, `exportMusicXML`, `exportMIDI`, `exportSVG`; PNG/PDF need a browser Canvas). No browser needed for data, SVG, MusicXML and MIDI.
- **Interactive editor**: mount `createEditor` or `<duoscore-editor>`; edit via `loadScore` / `setTitle` / `importFile` / `setLoopRange` / `setView` and read state via `getScore()` or the `change` event. `Score` JSON is the source of truth — never parse rendered SVG or edit `.ds-*` DOM to change notes.
- **Deterministic automation**: pass explicit `view` / `inputMethod` / `lang` / `theme`, wait for `.ds-root`, and use stable selectors `.ds-toolbar`, `.ds-score`, `[data-action="..."]`, `[data-note-index]`. Playwright CSS locators pierce the open Shadow DOM. Toolbar hooks include `input-method`, `sharp`, `grace`, `grace-degree`, `import`, `import-file`, `export`, `watermark`, etc. Staff input (`inputMethod: 'staff'`) types `C D E F G A B` (plain `G` inserts G, `Shift+G` toggles grace); jianpu input types `1`–`7` and `G` toggles grace.
- **Units & features**: `pitch` is MIDI (`60 = C4`, `REST = -1`), `duration` is quarter-note units (`1 = quarter`), `key` is semitones from C (`0 = 1=C`); barlines are derived. Optional `note.grace = { pitch }` adds a grace note; accidentals are derived from pitch vs. key (`#4` = degree 4 raised one semitone). Toggle features through `setImportEnabled`, `setExportEnabled`, `setThemeEnabled`, `setLanguageEnabled`, `setPerformExtensions`, `setZoom`, `setReadonly`, `setWatermark` and `setFollowPlayback`.

Paste this into an agent before it integrates DuoScore:

```text
Read AGENTS.md first. Use @duoscore/core for score data, @duoscore/io for JSON/MusicXML/MIDI/SVG/PNG/PDF, and @duoscore/editor or <duoscore-editor> for the UI. Treat Score JSON as the source of truth; do not scrape or edit rendered SVG/DOM. Prefer loadScore/getScore/importFile/export* APIs over synthetic clicks, set view/lang/theme explicitly, and verify state with getScore() or the change event.
```

## Packages

| Package                                                     | Description                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [`@duoscore/core`](./packages/core)                         | Data model, commands, undo/redo history, durations, pitch/key mapping, selection, JSON validation, demo scores                    |
| [`@duoscore/render`](./packages/render)                     | Pure-function SVG renderers for staff and jianpu, printed headers, grace notes, selection bands, watermarks and theme tokens      |
| [`@duoscore/player`](./packages/player)                     | AudioContext lookahead scheduler, loop/rate control, default Web Audio synth, injectable instruments                              |
| [`@duoscore/editor`](./packages/editor)                     | Framework-agnostic editor controller, toolbar, import/export, watermark, read-only, external sync, i18n/theme toggles and helpers |
| [`@duoscore/io`](./packages/io)                             | JSON, MusicXML, MIDI, SVG, PNG and PDF import/export                                                                              |
| [`@duoscore/plugins`](./packages/plugins)                   | Plugin manifest validation, registry loading, SHA-256 verification and runtime plugin manager                                     |
| [`@duoscore/plugin-ornaments`](./packages/plugin-ornaments) | Official plugin: articulations, ornaments and slurs for staff/jianpu with playback performance                                    |
| [`@duoscore/plugin-pitch`](./packages/plugin-pitch)         | Official plugin: accidentals, octave marks/playback and explicit pitch spelling                                                   |
| [`@duoscore/plugin-duration`](./packages/plugin-duration)   | Official plugin: double dots, fermatas/tremolo playback and tie controls                                                          |
| [`@duoscore/embed`](./packages/embed)                       | `<duoscore-editor>` Web Component, `attachIframeBridge`, IIFE CDN bundle (`dist/duoscore.min.js`)                                 |
| [`@duoscore/react`](./packages/react)                       | React binding component and imperative ref API                                                                                    |

Each package emits ESM + CJS + `.d.ts` and is tree-shakable. All packages are source-available under the [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc).

## Repository layout

```text
packages/
  core/     render/    player/    editor/    io/    embed/    react/
apps/
  landing/  → Vite + React landing page with a live embedded demo
  docs/     → VitePress documentation site (English + 简体中文)
docs/
  duoscore-prd.md  → product requirements document
```

## Development

Requirements: Node 20+ (developed on Node 26), pnpm 12 (via `packageManager`), Bun optional.

```bash
pnpm install
pnpm test          # Vitest unit tests (core/render/player/editor/io/embed/react)
pnpm typecheck     # all packages and apps
pnpm lint          # ESLint
pnpm build         # packages (tsup) then apps (Vite / VitePress)
pnpm test:e2e      # Playwright E2E (run after pnpm build; starts preview servers automatically)
pnpm dev           # landing page → http://localhost:5173
pnpm dev:docs      # docs site → http://localhost:5174/docs/
```

Landing page env vars: `VITE_DOCS_URL` (default `/docs/`), `VITE_LIVE_URL` (default `https://duoscore.codists.space`) and `VITE_GITHUB_URL` (default `https://github.com/winrabbit/duoscore`).
Docs env var: `VITE_LANDING_URL` (default `https://duoscore.codists.space`).

### One-click deploy

Requires a logged-in Cloudflare Wrangler session (`pnpm exec wrangler login`) and npm authentication for the `@duoscore` org (`npm login --registry=https://registry.npmjs.org`). npm 2FA OTP is prompted automatically when publishing.

```bash
pnpm deploy        # build, deploy Cloudflare Pages, and publish new package versions to npm
pnpm deploy:cf     # Cloudflare Pages only: landing at / + docs at /docs/
pnpm deploy:npm    # npm packages only, in dependency order
```

The script refuses a dirty working tree unless `DEPLOY_ALLOW_DIRTY=1`, skips package versions already present on npm, and accepts `NPM_OTP`, `NPM_REGISTRY`, `CF_PAGES_PROJECT` (`duoscore`) and `CF_PAGES_BRANCH` (`main`) overrides.

Live site: https://duoscore.codists.space · npm: https://www.npmjs.com/package/@duoscore/editor

## Status

Current release: **`0.3.4`**.

- **Done** — dual staff/jianpu views over one `Score` with printed-style headers, extension dashes and continuous selection bands; core commands/history, transposition, selection and demo songs (Ode to Joy, Jingle Bells, Twinkle, Midu Mountain Song); keyboard-first editing (dual jianpu 1–7 / staff C–B input methods with Auto/Jianpu/Staff selection and optional note-entry sound, title/author, lyrics, octave buttons, multi-select copy/paste, grace notes with 1–7 degree selector, `#` sharp accidentals); AudioContext playback with loop/rate/frame-synced cursor plus external audio/instrument sync and auto-scroll; read-only mode; import JSON/MusicXML/MIDI; export JSON/MusicXML/MIDI/SVG/PNG/PDF; optional watermark; API toggles for import/export, theme/language (follow system when disabled), read-only, watermark and follow-playback; en/zh i18n and light/dark themes; landing page with persisted live demo and bilingual docs; `@duoscore/embed` Web Component & IIFE bundle; `@duoscore/react`.
- **Not included** — OMR or image/PDF score import, live MIDI recording, tablature, chord stacks, multi-voice engraving, account/cloud storage. Full SoundFont integration remains a roadmap item (inject a custom `InstrumentSource` in the meantime).

## License

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc)

DuoScore is **source-available** under the [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc), a permissive MIT-style license with an explicit **NO CLAUDE** exclusion for Anthropic, PBC, its affiliates, personnel acting on its behalf, Claude / Claude Code, and related crawlers, models, products and training/evaluation pipelines. It is not OSI-approved open source.

See [LICENSE](./LICENSE) for the full terms.

© 2026 DuoScore contributors
