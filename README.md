# DuoScore

**One score. Two notations.** A source-available TypeScript score editor for the web with native **jianpu (numbered notation)** and **staff notation** views over a single data model, audio-clock playback, drag-to-loop practice, and a one-script embeddable Web Component.

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc) [![NO CLAUDE](https://img.shields.io/badge/NO-CLAUDE-b91c1c)](https://github.com/the-shop/mitnc)

**Live demo:** [duoscore.codists.space](https://duoscore.codists.space) · **npm:** [`@duoscore/editor`](https://www.npmjs.com/package/@duoscore/editor) · **GitHub:** [winrabbit/duoscore](https://github.com/winrabbit/duoscore)

[![DuoScore editor screenshot](./docs/assets/editor-demo.png)](https://duoscore.codists.space)

[简体中文](./README.zh-CN.md) · [Documentation](./apps/docs) · [Live demo source](./apps/landing) · [npm org](https://www.npmjs.com/org/duoscore)

## Why DuoScore?

- **Single data model** — staff and jianpu are two pure SVG views of the same `Score`. Transposition, cursor movement and section looping are implemented once and stay in sync across views.
- **Zero-drift playback** — note events are scheduled against `AudioContext.currentTime` with a 200 ms lookahead; the highlight cursor reads the same clock.
- **Loop practice** — drag across notes (or double-click a measure) to loop a phrase, with tied notes included whole and 0.5×–2× speed.
- **Keyboard-first jianpu entry** — digits 1–7, rests, dots, ties, octaves, durations, per-note lyrics and undo/redo.
- **Embed anywhere** — copy the `dist` CDN bundle (all runtime code in one minified file), use the `<duoscore-editor>` custom element, install `@duoscore/editor` from npm with React/Vue/vanilla JS, or bridge via iframe `postMessage`.
- **Bilingual + themed by default** — English and Chinese with browser detection and `localStorage` memory; light/dark themes driven by CSS custom properties that hosts can override.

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
  view: 'jianpu', // or 'staff'
  lang: 'auto', // auto | en | zh
  theme: 'auto', // auto | light | dark
});

editor.on('change', (score) => localStorage.setItem('score', JSON.stringify(score)));
editor.setLoopRange(8, 16);
editor.play();
```

### One script tag (CDN / Web Component)

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>

<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>
```

```js
const el = document.querySelector('duoscore-editor');
el.setLoopRange(8, 16);
el.play();
el.addEventListener('change', (e) => save(e.detail.score));
el.addEventListener('selectionChange', (e) => console.log(e.detail.selection));
```

### React

```tsx
import { DuoScore } from '@duoscore/react';
import { createDemoScore } from '@duoscore/core';

<DuoScore score={createDemoScore()} view="jianpu" lang="auto" theme="auto" />;
```

See the [docs](./apps/docs) for Vue, vanilla JS, Web Component and iframe guides.

## AI agents

Coding agents can use DuoScore headlessly or drive the real browser editor. The canonical instruction sheet is [`AGENTS.md`](./AGENTS.md); full guide: [AI agents](./apps/docs/guide/ai-agents.md) ([中文](./apps/docs/zh/guide/ai-agents.md)).

- **Headless data & SVG**: use `@duoscore/core` (`createEmptyScore`, `createNote`, `validateScore`, `transposeScore`), `@duoscore/render` (`render`) and `@duoscore/io` (`exportJSON`, `exportMusicXML`, `exportMIDI`). No browser needed.
- **Interactive editor**: mount `createEditor` or `<duoscore-editor>`; edit via `loadScore` / `setTitle` / `setLoopRange` / `setView` and read state via `getScore()` or the `change` event. `Score` JSON is the source of truth — never parse rendered SVG or edit `.ds-*` DOM to change notes.
- **Deterministic automation**: pass explicit `view` / `lang` / `theme`, wait for `.ds-root`, and use stable selectors `.ds-toolbar`, `.ds-score`, `[data-action="..."]`, `[data-note-index]`. Playwright CSS locators pierce the open Shadow DOM.
- **Units**: `pitch` is MIDI (`60 = C4`, `REST = -1`), `duration` is quarter-note units (`1 = quarter`), `key` is semitones from C (`0 = 1=C`); barlines are derived.

Paste this into an agent before it integrates DuoScore:

```text
Read AGENTS.md first. Use @duoscore/core for score data, @duoscore/io for JSON/MusicXML/MIDI/PDF, and @duoscore/editor or <duoscore-editor> for the UI. Treat Score JSON as the source of truth; do not scrape or edit rendered SVG/DOM. Prefer loadScore/getScore/export* APIs over synthetic clicks, set view/lang/theme explicitly, and verify state with getScore() or the change event.
```

## Packages

| Package                                 | Description                                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [`@duoscore/core`](./packages/core)     | Data model, commands, undo/redo history, durations, pitch/key mapping, JSON validation, demo scores  |
| [`@duoscore/render`](./packages/render) | Pure-function SVG renderers for staff and jianpu views, theme tokens                                 |
| [`@duoscore/player`](./packages/player) | AudioContext lookahead scheduler, loop/rate control, default Web Audio synth, injectable instruments |
| [`@duoscore/editor`](./packages/editor) | Framework-agnostic editor controller, toolbar, selection, i18n catalogues and theme helpers          |
| [`@duoscore/io`](./packages/io)         | JSON, MusicXML, MIDI and PDF import/export                                                           |
| [`@duoscore/embed`](./packages/embed)   | `<duoscore-editor>` Web Component, `attachIframeBridge`, IIFE CDN bundle (`dist/duoscore.min.js`)    |
| [`@duoscore/react`](./packages/react)   | React binding component and imperative ref API                                                       |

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
pnpm test          # Vitest unit tests (94 tests across core/render/player/editor/io/embed/react)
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

This repository implements the v0.1 MVP plus several v0.2/v0.3 items:

- **Done** — core model & commands/history; printed-style jianpu renderer with extension dashes; staff renderer with matching header and selection bands; player with lookahead scheduling, loop, frame-synced cursor and rate control; editor keyboard entry, per-note octave buttons, title/author editing, lyrics, Shift/Ctrl multi-select and multi-note copy/paste, selection drag/double-click, undo/redo, transposition, read-only mode, JSON/MusicXML/MIDI/PDF export; i18n (en/zh) and light/dark tokens; landing page with persisted live demo (selectable sample songs incl. Ode to Joy, Jingle Bells, Twinkle) and read-only preview; bilingual docs site; JSON + MusicXML + MIDI + PDF io; `@duoscore/embed` Web Component & IIFE bundle; `@duoscore/react`.
- **Not included** — OMR, live MIDI recording, tablature, chord stacks, multi-voice engraving, account/cloud storage. Full SoundFont integration remains a roadmap item (inject a custom `InstrumentSource` in the meantime).

## License

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc)

DuoScore is **source-available** under the [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc), a permissive MIT-style license with an explicit **NO CLAUDE** exclusion for Anthropic, PBC, its affiliates, personnel acting on its behalf, Claude / Claude Code, and related crawlers, models, products and training/evaluation pipelines. It is not OSI-approved open source.

See [LICENSE](./LICENSE) for the full terms.

© 2026 DuoScore contributors
