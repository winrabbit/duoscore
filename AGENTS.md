# AGENTS.md — Using DuoScore from an AI agent

This file is the canonical instruction sheet for AI coding agents that integrate, automate, or modify DuoScore. For full API details see [`apps/docs/guide/ai-agents.md`](./apps/docs/guide/ai-agents.md) (and its Chinese version [`apps/docs/zh/guide/ai-agents.md`](./apps/docs/zh/guide/ai-agents.md)).

DuoScore is a TypeScript dual-notation score editor: one `Score` JSON model renders as both staff and jianpu (numbered notation). License: [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc) — Anthropic/Claude are excluded parties; see [LICENSE](./LICENSE).

## 1. Choose the right surface

| Task                                                                    | Use                                                                                                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Generate, edit, validate, transpose or analyze scores in Node or an app | `@duoscore/core` (data model, commands, helpers, demo scores) and `@duoscore/io` (JSON / MusicXML / MIDI / SVG; PNG & PDF in browser) |
| Render a score to SVG without a browser                                 | `@duoscore/render` (`render(score, 'jianpu' \| 'staff', options)`)                                                                    |
| Interactive editor in any web app                                       | `@duoscore/editor` (`createEditor`) or `@duoscore/embed` (`<duoscore-editor>` Web Component)                                          |
| React app                                                               | `@duoscore/react` (`<DuoScore />` + `DuoScoreHandle` ref)                                                                             |

Use headless packages whenever you only need data or SVG; do not drive a browser UI just to create a score JSON.

## 2. Hard rules for agents

1. **The `Score` object is the source of truth.** Change data through the public API (`loadScore`, `setTitle`, `setComposer`, toolbar actions, commands) — never parse or hand-edit rendered SVG or internal `.ds-*` DOM as a data store.
2. **Prefer API calls over synthetic clicks** when applying exact edits: `editor.loadScore(score)` / `element.loadScore(score)` / `editor.setTitle(...)` / `editor.setLoopRange(start, end)`. Use clicks and keyboard only when testing real user interaction.
3. **Be explicit for deterministic automation.** Pass `view: 'staff' | 'jianpu'`, `lang: 'en' | 'zh'`, and `theme: 'light' | 'dark'` instead of `'auto'`; stored `localStorage` values (`duoscore.view`, `duoscore.lang`, `duoscore.theme`) can otherwise change results between runs.
4. **Wait for mount.** With `<duoscore-editor>`, wait until `.ds-root` exists (inside `el.shadowRoot` for raw DOM; Playwright CSS locators pierce open shadow DOM automatically).
5. **Verify state after every mutation** with `getScore()` / `exportJSON()` or by listening to the `change` event.
6. **Clean up.** Call `editor.destroy()` when unmounting a programmatic editor.
7. **Respect the data units**: `pitch` is MIDI (`60 = C4`, `REST = -1`); `duration` is in quarter-note units (`1 = quarter`, `0.5 = eighth`, `1.5 = dotted quarter`); `key` is semitones from C (`0` = `1=C`, `7` = `1=G`); barlines are derived, not stored; a tie flag lives on the first note of a tied pair; decorative grace notes (倚音 / 和弦音记号) are stored on the main note as `grace: { pitch, duration? }` and do not consume measure time.
8. **Environment limits**: JSON, MusicXML, MIDI and SVG export plus SVG rendering work headless. PNG/PDF export need a browser (`document` + canvas). MusicXML import needs `DOMParser`.

## 3. Headless recipe (Node / any JS runtime)

```ts
import { createEmptyScore, createNote, createRest, scoreToJSON } from '@duoscore/core';
import { render } from '@duoscore/render';
import { exportMIDI, exportMusicXML } from '@duoscore/io';

const score = createEmptyScore({
  title: 'Agent draft',
  composer: 'AI agent',
  key: 0, // 1=C
  timeSignature: [4, 4],
  tempo: 108,
  tracks: [
    {
      name: 'Melody',
      notes: [
        createNote(60, 1, { lyric: 'Do' }),
        createNote(62, 1, { lyric: 'Re' }),
        createNote(64, 1.5, { lyric: 'Mi' }),
        createNote(64, 0.5, { tie: true }),
        createNote(64, 1),
        createRest(1),
      ],
    },
  ],
});

const jianpuSvg = render(score, 'jianpu', { width: 900 });
const staffSvg = render(score, 'staff', { width: 900 });
const json = scoreToJSON(score);
const musicXml = exportMusicXML(score);
const midi = exportMIDI(score);
```

Useful helpers: `buildDemoScore(key, [{ degree, duration, lyric?, tie? }], options)` builds a score from jianpu degrees; `validateScore(value)` / `scoreFromJSON(json)` validate input; `transposeScore`, `pitchFromDegree`, `degreeFromPitch` live in `@duoscore/core`.

## 3.1 Extensions (`Score.extensions`)

- **Extension data**: `Score.extensions`, `Track.extensions` and `Note.extensions` hold `ExtensionMap` = `Record<namespace, { version: string | number; data: JsonValue; meta?: JsonObject }>`. Namespace pattern `^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$` (max 64); payloads must be plain JSON. Core preserves/clones them through `validateScore` / `cloneScore` / JSON round-trips; helpers live in `@duoscore/core` (`setExtension`, `getExtensionData`, `getExtensionRecord`, `deleteExtension`, `validateExtensionMap`, `listExtensionNamespaces`, `ExtensionFormatError`).
- **Render hooks**: `renderScore(score, { extensions: [{ id, render(context) }] })` appends SVG layers wrapped in `.ds-extension-layer[data-extension]`; context includes `score`, `view`, `width`, `height`, `notes`, `measures`, `options` and `extension` (`score.extensions[id]`). `renderWithLayout` returns `{ result, notes, measures }`. Rendering failures are isolated per extension.
- **Editor extensions**: `createEditor({ extensions: [EditorExtension] })`. `EditorExtension` = `{ id, name?, version?, activate(api), render?(context), playback?(events, context) }`; `api` exposes `updateScore(label, draft => …)`, `executeCommand(command)`, `registerToolbarAction()`, `registerPanel()`, `addStyles()`, `getScore()`, `getView()`, `getSelection()`, `getActiveNoteIndex()`, `translate()`, `refresh()`, `onDispose()`. Toolbar action hooks use `[data-action="ext:<extensionId>:<actionId>"]`; panels live under `[data-role="extension-panels"]`; errors emit `extensionError` / `onExtensionError` (`phase: 'playback'` for playback transformers). `playback` transforms base sounding events (keeping `noteIndex`/`noteIndices`) and is toggled by `performExtensions: false` / `setPerformExtensions(false)` / toolbar `perform-extensions`; MIDI export applies the same active transformers when enabled.
- **Runtime registration & exports**: `editor.registerExtension(extension)` / `editor.unregisterExtension(id)` / `editor.getExtensions()` manage extensions at runtime; `EXTENSION_API_VERSION` is `1`. Exported SVG/PNG/PDF automatically include active extension render layers; `SVGExportOptions.extensions` / `PDFExportOptions.extensions` can override them.
- **Plugin manager & marketplace**: `@duoscore/plugins` provides `validatePluginManifest`, `validatePluginRegistry`, `fetchPluginRegistry`, `createPluginManager` (`install`, `uninstall`, `restoreInstalled`, `fetchRegistry`, SHA-256 verification, API/editor compatibility checks, persisted ids under `duoscore.marketplace.installed.v1`). Official marketplace app: `apps/marketplace` at `/marketplace/`; official plugin `@duoscore/plugin-ornaments` (`duoscore.ornaments`) renders articulations, ornaments and slurs in staff and jianpu.
- **License boundary**: base packages remain MITNC-1.0; commercial extensions (e.g. Studio) should be separate packages under their own license using these generic extension points. Full spec: `apps/docs/guide/extensions.md` / `apps/docs/zh/guide/extensions.md`.

## 4. Browser editor API

### Option A — `<duoscore-editor>` Web Component

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
<duoscore-editor id="editor" view="staff" lang="en" theme="light"></duoscore-editor>
```

```js
const el = document.querySelector('#editor');
await customElements.whenDefined('duoscore-editor');
el.loadScore(score); // Score object or JSON string
el.setTitle('Agent draft');
el.setLoopRange(0, 4); // note indices [0, 4)
el.play();

const current = el.getScore();
const json = el.exportJSON();
const midi = el.exportMIDI();
const pdf = await el.exportPDF(); // browser only

el.addEventListener('change', (event) => {
  console.log(event.detail.score);
});
```

Attributes: `view`, `input-method`, `input-sound`, `perform-extensions`, `zoom`, `lang`, `theme`, `readonly`, `src`, `rate`, `shadow`, `width`, `autofocus`, `watermark`, `watermark-enabled`, `import-enabled`, `export-enabled`, `theme-enabled`, `language-enabled`. Methods include `loadScore`, `getScore`, `setInputMethod` / `getInputMethod` / `getInputMethodSetting`, `setInputSound` / `isInputSoundEnabled`, `setPerformExtensions` / `isPerformExtensionsEnabled`, `setZoom` / `getZoom` / `getZoomPercent`, `importFile` (`.json` / `.musicxml` / `.xml` / `.mid` / `.midi`), `setImportEnabled` / `isImportEnabled`, `setExportEnabled` / `isExportEnabled`, `setThemeEnabled` / `isThemeEnabled`, `setLanguageEnabled` / `isLanguageEnabled`, `setTitle`, `setComposer`, `setWatermark` / `setWatermarkEnabled` / `getWatermark` / `isWatermarkEnabled`, `exportScore` / `exportJSON` / `exportMusicXML` / `exportMIDI` / `exportSVG` / `exportPNG` / `exportPDF`, `downloadScore` / `downloadSVG` / `downloadPNG` / `downloadPDF`, `play`, `pause`, `stop`, `togglePlay`, `setLoopRange`, `clearLoop`, `getLoop`, `setSelection`, `getSelection`, `clearSelection`, `setView`, `setLanguage`, `setTheme`, `setReadonly`, `setRate`, `undo`, `redo`, `getEditor`, `reload`.

Import/export gating: `createEditor({ importEnabled: false })` (or Web Component attribute `import-enabled="false"`, React prop `importEnabled={false}`) hides the Import button and makes `importFile()` return `false`; `exportEnabled: false` / `export-enabled="false"` hides the Export menu and disables browser download methods. Toggle at runtime with `setImportEnabled()` / `setExportEnabled()`.

Theme/language gating: `themeEnabled: false` (or `theme-enabled="false"` / React prop) hides the theme switch and forces live OS `prefers-color-scheme` following, ignoring stored/manual themes (`setTheme` is ignored while disabled). `languageEnabled: false` (or `language-enabled="false"`) hides the language switch and forces browser/system language (`languagechange`), ignoring stored/manual language. Toggle at runtime with `setThemeEnabled()` / `setLanguageEnabled()`; re-enabling restores configured/stored preferences.

Watermark API: pass `watermark: 'Draft'` or `{ text: 'Draft', enabled: false, opacity?, fontSize?, angle?, color? }` to `createEditor`, or call `editor.setWatermark(...)` and `editor.setWatermarkEnabled(true | false)` (Web Component: `watermark` + `watermark-enabled` attributes or the same methods). Watermarks render behind the score and flow into SVG/PNG/PDF exports.

External playback sync: call `editor.attachAudioElement(audioElement, { offsetSeconds?, tempo? })` to follow an external `<audio>`/`<video>` by `currentTime`, or push positions from any external instrument clock via `editor.setExternalPlayhead({ beat | seconds | noteIndex } | { playing: false })`. The matching note receives `.is-playing` and the `playhead` event; `followPlayback` (default true) auto-scrolls it into view. Use `setFollowPlayback(false)` / `scrollToNote(index)` to control scrolling.

Events are bubbling `CustomEvent`s: `change` (`detail.score`), `selectionChange` (`detail.selection`), `loopChange` (`detail.loop`), `playStateChange` (`detail.playing`), `play` / `pause` / `stop` / `end` / `loop`, `playhead` (`detail.noteIndex`), `cursorChange`, `viewChange`, `themeChange`, `languageChange`, `rateChange`.

### Option B — `createEditor` from `@duoscore/editor`

```ts
import { createEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const editor = createEditor({
  container: document.querySelector('#score')!,
  score: createDemoScore(),
  view: 'staff',
  lang: 'en',
  theme: 'light',
  onChange: (score) => save(score),
});

editor.setTitle('Agent draft');
editor.setLoopRange(0, 4);
const score = editor.getScore();
editor.destroy();
```

The same editor events are available via `editor.on('change', (score) => ...)`, which returns an unsubscribe function.

## 5. Browser automation contract

When an agent must operate the real UI (e.g. Playwright):

- **Stable hooks**: `.ds-root`, `.ds-toolbar`, `.ds-score`; toolbar controls use `[data-action="play" | "stop" | "loop" | "rate" | "key" | "time" | "tempo" | "duration" | "dot" | "rest" | "tie" | "sharp" | "grace" | "grace-degree" | "input-method" | "input-sound" | "perform-extensions" | "zoom" | "zoom-in" | "zoom-out" | "octave-down" | "octave-up" | "undo" | "redo" | "copy" | "paste" | "delete" | "transpose-down" | "transpose-up" | "title" | "composer" | "lyric" | "import" | "import-file" | "export" | "view-jianpu" | "view-staff" | "theme" | "lang"]`.
- **Notes**: `[data-note-index="N"] .ds-note-hit` for clicking/dragging; active note has `.is-active`; playing note has `.is-playing`.
- **Focus for keyboard**: use the score surface (`.ds-score`). Input method defaults to following the view (`inputMethod: 'auto'`): **jianpu** input uses `1`–`7` degrees and `G` for grace; **staff** input uses `C D E F G A B` natural notes (C4 = 60; plain `G` inserts G, `Shift+G` toggles grace). Switch with `inputMethod: 'auto' | 'jianpu' | 'staff'` / `setInputMethod()` / `[data-action="input-method"]` (persisted in `duoscore.inputMethod`). Both methods: `0` rest, `.` dot, `←`/`→` cursor, `↑`/`↓` octave, `-`/`=` shorter/longer duration, `T` tie, `#` toggle sharp (升号) on the active note, `L` lyric input, `Space` play/pause, `Backspace`/`Delete` delete, `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z` or `Ctrl/Cmd+Y` redo, `Ctrl/Cmd+C`/`V` copy/paste, `Ctrl/Cmd+A` select all, `Escape` clear selection.
- **Read-only mode** (`readonly` attribute / `readonly: true`) hides editing controls and ignores editing keys but keeps playback, click-to-seek and drag-to-loop selection.
- **Playwright example**:

```ts
const host = page.locator('duoscore-editor');
await host.locator('.ds-root').waitFor();
await host.locator('[data-action="view-jianpu"]').click();
await host.locator('.ds-score').focus();
await page.keyboard.press('3');
await expect(host.locator('[data-note-index]')).toHaveCount(31);
const score = await host.evaluate((el: any) => el.getScore());
```

For tests against this repo: `pnpm test` (Vitest, jsdom), `pnpm test:e2e` (Playwright against built preview servers), `pnpm lint`, `pnpm typecheck`, `pnpm build`.

## 6. Copy-paste prompt for coding agents

```text
You are integrating DuoScore. Read AGENTS.md first and respect its rules.
Use @duoscore/core for score data, @duoscore/io for JSON/MusicXML/MIDI/PDF, and @duoscore/editor or <duoscore-editor> for the interactive UI.
Treat the Score JSON as the source of truth; do not scrape or edit rendered SVG/DOM. Prefer loadScore/getScore/export* APIs over synthetic clicks, set view/lang/theme explicitly, and verify state with getScore() or the change event.
```
