# Getting started

DuoScore is a monorepo of small TypeScript packages that together provide a dual-notation (jianpu + staff) score editor for the web. This page gets a working editor on screen in a few minutes.

Try it online at [duoscore.codists.space](https://duoscore.codists.space), or browse the packages on [npm](https://www.npmjs.com/package/@duoscore/editor).

Optional watermark: pass `watermark` in the editor config / `<duoscore-editor watermark="...">`, or call `editor.setWatermark(...)` and `editor.setWatermarkEnabled(false/true)` to toggle it. Keyboard input has two methods: **Jianpu** uses `1`–`7` scale degrees in the current key, while **Staff** uses letter names `C D E F G A B` (C4 = 60, D4 = 62 … B4 = 71). `inputMethod: 'auto'` (default) follows the active view — staff view defaults to letters and jianpu view to digits — and the toolbar **Input / 输入法** selector or `editor.setInputMethod('auto' | 'jianpu' | 'staff')` overrides and remembers the choice. In staff input mode plain `G` inserts note G while `Shift+G` toggles grace. Note-entry feedback sounds are on by default (`inputSound: true`); toggle them with the toolbar **Sound / 音效** button or `editor.setInputSound(false)` (persisted as `duoscore.inputSound`). Sharp accidentals (♯ / 升号) can be toggled on the active note with the **Sharp / 升号** toolbar button or the `#` shortcut (for example `4` → `#4`, or `C` → `#C`), and render with an accidental before the jianpu digit and on the staff. Grace notes (倚音 / 和弦音记号) can be added in the editor with the **Grace / 倚音** toolbar button or the `G` shortcut on the active note, with a degree selector (`None / 1–7`) for records such as 2, 3 or 4, or through `note.grace = { pitch }`. The toolbar Import button accepts `.json`, `.musicxml`/`.xml` and `.mid`/`.midi`; API flags `importEnabled` / `exportEnabled` (or Web Component attributes `import-enabled` / `export-enabled`) and runtime `setImportEnabled()` / `setExportEnabled()` toggle import/export controls. `themeEnabled: false` and `languageEnabled: false` hide the respective switches and make the editor follow the system color scheme and browser language automatically. When driving playback from an external audio element or instrument clock, call `editor.attachAudioElement(audio)` or `editor.setExternalPlayhead({ beat })`; the score highlights the current note and auto-scrolls to it (`followPlayback` is enabled by default).

## Install

```bash
# with pnpm (Bun and npm work too)
pnpm add @duoscore/editor @duoscore/core
```

For zero-build embedding, use the CDN single-file bundle instead:

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
```

## Create an editor

```ts
import { createEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const editor = createEditor({
  container: document.querySelector('#score')!,
  score: createDemoScore(),
  view: 'jianpu', // 'jianpu' | 'staff'
  lang: 'auto', // 'auto' | 'en' | 'zh'
  theme: 'auto', // 'auto' | 'light' | 'dark'
});

editor.on('change', (score) => {
  localStorage.setItem('my-score', JSON.stringify(score));
});

editor.play();
```

The editor renders its own toolbar and score surface inside `container`, injects scoped `.ds-*` styles, and does not require React, Vue or any other framework.

## Try the keyboard workflow

Click the score to focus it:

| Key                                      | Action                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------- |
| `1`–`7`                                  | Insert a scale degree in the current key (`1=C` …)                                      |
| `0`                                      | Insert a rest                                                                           |
| `.`                                      | Toggle an augmentation dot on the active note (or the next note when no note is active) |
| `←` / `→`                                | Move the insertion cursor                                                               |
| `↑` / `↓`                                | Change the active note's octave by one (same as the **Higher / Lower** toolbar buttons) |
| `-` / `=`                                | Make the next note shorter / longer (quarter → eighth → sixteenth…)                     |
| `Backspace` / `Delete`                   | Delete the active note / forward note or selection                                      |
| `T`                                      | Toggle a tie on the active note                                                         |
| `L`                                      | Focus the lyric field of the active note (`Enter` moves to the next note)               |
| `Space`                                  | Play / pause                                                                            |
| `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`         | Undo / redo                                                                             |
| `Ctrl/Cmd+C`, `Ctrl/Cmd+V`, `Ctrl/Cmd+A` | Copy selection/active note, paste at cursor, select all                                 |
| `Shift` + click / `Shift` + `←` `→`      | Select a contiguous range of notes from the anchor                                      |
| `Ctrl/Cmd` + click                       | Toggle individual notes in a non-contiguous multi-selection                             |

Click a note to make it active (after typing a digit, the newly inserted note is active too), then press `↑` / `↓` or click the **Higher / Lower** (低音 / 高音) buttons in the toolbar to add or remove octave dots. Each click moves only the active note by one octave; the new octave is also used for subsequently entered notes. Rests cannot be shifted. The separate `♯↓` / `♯↑` buttons transpose the entire score by a semitone.

Drag across notes to select a loop region; double-click a note to select its whole measure. Hold `Shift` and click (or `Shift+←/→`) to select a contiguous range; hold `Ctrl/Cmd` and click notes to add or remove individual notes from a non-contiguous selection. Use the **Copy / Paste** toolbar buttons or `Ctrl/Cmd+C` / `Ctrl/Cmd+V` to copy and paste the whole selection (lyrics, ties and durations are preserved); `Delete`/`Backspace` removes all selected notes as one undo step. Press `Escape` to clear the selection.

Use the **Title** and **Author** fields at the top of the toolbar to edit the song title (`score.title`) and composer/author credit (`score.composer`); both update the score header live, support undo/redo, and are hidden in read-only mode. They can also be set programmatically with `editor.setTitle(...)` / `editor.setComposer(...)`.

Use the **Export…** select in the toolbar (available in read-only mode as well) to download JSON, MusicXML, MIDI, SVG, PNG or PDF; the same formats are available from code via `editor.exportJSON()` / `editor.exportMusicXML()` / `editor.exportMIDI()` / `editor.exportSVG()` / `editor.exportPNG()` / `editor.exportPDF()` or `@duoscore/io`. Set `readonly: true` (or `<duoscore-editor readonly>`) for view-and-play-only integrations: editing controls are hidden while playback, click-to-seek and drag-to-loop selection keep working.

## Try it as a Web Component

```html
<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>

<script>
  const el = document.querySelector('duoscore-editor');
  el.addEventListener('change', (event) => save(event.detail.score));
  el.addEventListener('selectionChange', (event) => {
    console.log('loop selection', event.detail.selection);
  });

  el.setLoopRange(8, 16);
  el.play();
</script>
```

## Packages

| Package            | Purpose                                                                     |
| ------------------ | --------------------------------------------------------------------------- |
| `@duoscore/core`   | Data model, commands, history, durations, pitch mapping, JSON serialization |
| `@duoscore/render` | Pure-function SVG renderers for jianpu and staff, theme tokens              |
| `@duoscore/player` | AudioContext scheduler, Web Audio synth, loop and rate control              |
| `@duoscore/editor` | Framework-agnostic interactive editor, i18n and theme helpers               |
| `@duoscore/io`     | JSON and MusicXML import/export                                             |
| `@duoscore/embed`  | `<duoscore-editor>` Web Component + IIFE CDN bundle                         |
| `@duoscore/react`  | React binding component                                                     |

## Next steps

- Read the [architecture overview](./architecture) to understand the package boundaries.
- Learn the [data model](./data-model) that both views share.
- Explore the [editor API](../api/editor) or pick an integration guide.
