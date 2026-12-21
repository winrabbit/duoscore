# AI agents

DuoScore is designed to be used by AI coding agents as a library first and a UI second. An agent can generate, edit, validate, render and export scores without touching the DOM, or mount the real editor and drive it through a small, stable API.

> License note: DuoScore is source-available under the [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc). Anthropic, PBC and its affiliates, Claude / Claude Code, and related crawlers, models and pipelines are excluded parties. See [LICENSE](https://github.com/winrabbit/duoscore/blob/main/LICENSE).

The repository-level instruction file is [`AGENTS.md`](https://github.com/winrabbit/duoscore/blob/main/AGENTS.md); point your coding agent at it before asking it to integrate DuoScore.

## Pick the right surface

| Agent task                                                | Use                                                                              |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Generate, edit, validate, transpose or analyze score data | `@duoscore/core` + `@duoscore/io`                                                |
| Render staff or jianpu SVG without a browser              | `@duoscore/render`                                                               |
| Embed an interactive editor in HTML                       | `<duoscore-editor>` from `@duoscore/embed` (one script tag)                      |
| Mount an editor in React / Vue / vanilla JS               | `createEditor` from `@duoscore/editor`, or `<DuoScore />` from `@duoscore/react` |
| Automate the real UI (Playwright, browser agents)         | `data-action` selectors and the public element / editor API                      |

For a pure data or image task, do not open a browser: `@duoscore/core`, `@duoscore/render` and `@duoscore/io` run headlessly. PDF export requires a browser canvas, and MusicXML import requires `DOMParser`.

## Agent contract

1. **`Score` JSON is the source of truth.** Never parse rendered SVG or hand-edit `.ds-*` DOM to change notes. Use the public methods or core commands.
2. **Prefer API over clicks for exact edits.** Call `loadScore`, `setTitle`, `setComposer`, `setLoopRange`, `setView`, etc. Use clicking and keyboard input only when verifying real interaction.
3. **Be explicit.** Pass `view: 'staff' | 'jianpu'`, `lang: 'en' | 'zh'` and `theme: 'light' | 'dark'` instead of `'auto'` for deterministic runs. The editor persists `duoscore.view`, `duoscore.lang` and `duoscore.theme` in `localStorage`.
4. **Wait for mount before querying UI.** For `<duoscore-editor>`, wait for `.ds-root` to exist (in `el.shadowRoot` with raw DOM; Playwright CSS locators pierce open shadow DOM).
5. **Verify after every mutation** with `getScore()`, `exportJSON()` or the `change` event.
6. **Clean up** programmatic editors with `editor.destroy()`.

## Score data units

```ts
interface Score {
  key: number; // semitones from C: 0 = 1=C, 7 = 1=G
  timeSignature: [number, number];
  tempo: number; // BPM, quarter-note beat
  tracks: Array<{ name: string; notes: Note[] }>;
  title?: string;
  composer?: string;
}

interface Note {
  pitch: number; // MIDI pitch, 60 = C4, REST = -1
  duration: number; // quarter note = 1, eighth = 0.5, dotted quarter = 1.5
  lyric?: string;
  tie?: boolean; // placed on the first note of a tied pair
}
```

Barlines, underlines and staff spacing are derived from durations and `timeSignature` — never store them. Ties chain forward across same-pitch notes.

## Headless recipe

```ts
import { createEmptyScore, createNote, createRest, scoreToJSON } from '@duoscore/core';
import { render } from '@duoscore/render';
import { exportMIDI, exportMusicXML, exportSVG } from '@duoscore/io';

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
const svg = exportSVG(score, { view: 'jianpu', theme: 'light' });
```

Useful helpers in `@duoscore/core`: `buildDemoScore(key, degrees)` builds a score from jianpu degrees, `validateScore` / `scoreFromJSON` validate input, `transposeScore` transposes while preserving spelling, and `pitchFromDegree` / `degreeFromPitch` convert between MIDI and scale degrees.

## Interactive editor APIs

### Web Component (one script tag)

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
  save(event.detail.score);
});
```

Attributes: `view`, `lang`, `theme`, `readonly`, `src`, `rate`, `shadow`, `width`, `autofocus`.

Methods: `loadScore`, `getScore`, `importFile`, `setTitle`, `setComposer`, `setWatermark`, `setWatermarkEnabled`, `getWatermark`, `isWatermarkEnabled`, `setImportEnabled`, `isImportEnabled`, `setExportEnabled`, `isExportEnabled`, `setThemeEnabled`, `isThemeEnabled`, `setLanguageEnabled`, `isLanguageEnabled`, `setExternalPlayhead`, `attachAudioElement`, `detachAudioElement`, `setFollowPlayback`, `scrollToNote`, `exportScore`, `exportJSON`, `exportMusicXML`, `exportMIDI`, `exportSVG`, `exportPNG`, `exportPDF`, `downloadScore`, `downloadSVG`, `downloadPNG`, `downloadPDF`, `play`, `pause`, `stop`, `togglePlay`, `setLoopRange`, `clearLoop`, `getLoop`, `setSelection`, `getSelection`, `clearSelection`, `setView`, `getView`, `setInputMethod`, `getInputMethod`, `getInputMethodSetting`, `setInputSound`, `isInputSoundEnabled`, `setLanguage`, `setTheme`, `setReadonly`, `setRate`, `undo`, `redo`, `getPlayer`, `getEditor`, `reload`.

Events (bubbling `CustomEvent`s): `change`, `selectionChange`, `loopChange`, `playStateChange`, `play`, `pause`, `stop`, `end`, `loop`, `playhead`, `cursorChange`, `viewChange`, `themeChange`, `languageChange`, `rateChange`.

See the [Web Component guide](../integrations/web-component) and [`@duoscore/embed` API](../api/embed) for the full reference.

### `createEditor`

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

editor.setLoopRange(0, 4);
editor.setTitle('Agent draft');
const score = editor.getScore();
editor.destroy();
```

`editor.on('change', (score) => ...)` subscribes to events and returns an unsubscribe function. See [`@duoscore/editor` API](../api/editor).

## Browser automation contract

When a browser agent needs to operate the real UI:

- **Selectors**: mount root `.ds-root`, toolbar `.ds-toolbar`, score surface `.ds-score`.
- **Toolbar actions**: `[data-action="play"]`, `stop`, `loop`, `rate`, `key`, `time`, `tempo`, `duration`, `dot`, `rest`, `tie`, `sharp` (toggle sharp accidental), `octave-down`, `octave-up`, `undo`, `redo`, `copy`, `paste`, `delete`, `transpose-down`, `transpose-up`, `title`, `composer`, `lyric`, `export`, `import`, `import-file` (hidden file input), `grace` (toggle grace note), `grace-degree` (select `None` / `1`–`7`), `input-method` (select `auto` / `jianpu` / `staff`), `input-sound` (toggle note-input preview sound), `perform-extensions` (toggle plugin performance marks), `zoom` (select `0.5`–`2`), `zoom-in`, `zoom-out`, `view-jianpu`, `view-staff`, `theme`, `lang`.
- **Notes**: `[data-note-index="N"] .ds-note-hit` for clicking or dragging; active notes carry `.is-active`; the playing note carries `.is-playing`.
- **Keyboard** (focus `.ds-score`; input method defaults to following the view): in **jianpu** input method `1`–`7` insert scale degree and `G` toggles grace; in **staff** input method `C D E F G A B` insert natural notes (C4 = 60; plain `G` inserts G, `Shift+G` toggles grace). Both: `0` rest, `.` dot, `#` toggle sharp accidental (升号), `←`/`→` cursor, `↑`/`↓` octave, `-`/`=` duration, `T` tie, `L` lyric input, `Space` play/pause, `Backspace`/`Delete` delete, `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z` or `Ctrl/Cmd+Y` redo, `Ctrl/Cmd+C`/`V` copy/paste, `Ctrl/Cmd+A` select all, `Escape` clear selection.
- **Read-only** (`readonly` attribute or `readonly: true`) hides editing controls and ignores editing keys while keeping playback, click-to-seek and drag-to-loop selection.

```ts
// Playwright example (CSS locators pierce open shadow DOM)
const host = page.locator('duoscore-editor');
await host.locator('.ds-root').waitFor();
await host.locator('[data-action="view-jianpu"]').click();
await host.locator('.ds-score').focus();
await page.keyboard.press('3');
await expect(host.locator('[data-note-index]')).toHaveCount(31);
const score = await host.evaluate((el: any) => el.getScore());
```

## Copy-paste prompt for coding agents

```text
You are integrating DuoScore. Read AGENTS.md first and respect its rules.
Use @duoscore/core for score data, @duoscore/io for JSON/MusicXML/MIDI/PDF,
and @duoscore/editor or <duoscore-editor> for the interactive UI.
Treat the Score JSON as the source of truth; do not scrape or edit rendered SVG/DOM.
Prefer loadScore/getScore/export* APIs over synthetic clicks, set view/lang/theme
explicitly, and verify state with getScore() or the change event.
```
