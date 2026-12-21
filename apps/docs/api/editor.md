# @duoscore/editor

Framework-agnostic interactive editor with toolbar, keyboard/pointer input, selection loop, i18n catalogues and theme handling. It imports `@duoscore/core`, `@duoscore/render` and `@duoscore/player`, and injects only scoped `.ds-*` CSS.

```ts
import { createEditor, DuoScoreEditor } from '@duoscore/editor';
```

## Creating an editor

```ts
const editor = createEditor({
  container: document.querySelector('#score')!,
  score, // Score object or JSON string; defaults to an empty score
  view: 'auto', // 'auto' | 'jianpu' | 'staff' (auto: saved choice, default staff)
  inputMethod: 'auto', // 'auto' follows view | 'jianpu' (1–7) | 'staff' (C D E F G A B, C4 = 60)
  inputSound: true, // play a short preview tone when entering or repitching notes
  performExtensions: true, // apply plugin playback marks (ornaments, octave marks, fermata, tremolo)
  zoom: 1, // score zoom factor 0.5–2 (1 = 100%; toolbar select / −/+ buttons persist to duoscore.zoom)
  lang: 'auto', // 'auto' | 'en' | 'zh' | code with a matching catalogue
  theme: 'auto', // 'auto' | 'light' | 'dark'
  readonly: false, // hide editing UI; keeps playback + loop selection
  shadow: false, // mount inside a Shadow DOM when true
  width: 900, // fallback width before layout measurement
  rate: 1, // playback rate
  autofocus: false, // focus the score surface on mount
  followPlayback: true, // auto-scroll the score to keep the active/playing note visible
  importEnabled: true, // show the Import button and allow importFile()
  exportEnabled: true, // show the Export menu and allow browser downloads
  themeEnabled: true, // false: hide theme switch and always follow system color scheme
  languageEnabled: true, // false: hide language switch and always follow browser/system language
  watermark: { text: 'Internal Draft', enabled: true }, // optional; string, object, or null/false
  // watermark: 'Internal Draft', // shorthand string form
  // watermark: { text: 'Internal Draft', enabled: false, opacity: 0.12, fontSize: 32, angle: -28 },
  extensions: [], // optional EditorExtension[] (toolbar actions, panels, render overlays, commands)
  catalogs: undefined, // extra translation catalogues { lang: { key: text } }
  onChange: (score) => {},
  onSelectionChange: (selection) => {},
  onPlayStateChange: (playing) => {},
  onThemeChange: (theme) => {},
  onLanguageChange: (lang) => {},
});
```

`DuoScoreEditor` is the class behind `createEditor`; both are exported.

## Methods

### Score & view

| Method                                                                                               | Description                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loadScore(input)`                                                                                   | Validate and load a `Score` object/JSON string; resets cursor, selection, history and playback; emits `change`                                                 |
| `getScore()`                                                                                         | Deep clone of the current score                                                                                                                                |
| `setTitle(title)`                                                                                    | Update the song title (`score.title`, empty clears it); undoable and live-previewed in the score header                                                        |
| `setComposer(composer)`                                                                              | Update the composer/author credit (`score.composer`, empty clears it); undoable                                                                                |
| `exportScore(format, options?)`                                                                      | Serialize: `'json'` / `'musicxml'` / `'svg'` strings, `'midi'` `Uint8Array`, `'png'` / `'pdf'` `Promise<Uint8Array>`                                           |
| `exportJSON()` / `exportMusicXML()` / `exportMIDI()` / `exportSVG()` / `exportPNG()` / `exportPDF()` | Format-specific exports; SVG/PNG/PDF use the current view (PNG/PDF use Canvas rasterization)                                                                   |
| `downloadScore(format, options?)`                                                                    | Trigger a browser download (`json` / `musicxml` / `midi` / `svg` / `png` / `pdf`); available in read-only mode too                                             |
| `downloadSVG()` / `downloadPNG()` / `downloadPDF()`                                                  | Convenience download methods for the current view                                                                                                              |
| `setView(view, { persist? })` / `getView()`                                                          | Switch `'jianpu'` ⇄ `'staff'` keeping cursor/selection; toolbar clicks persist to `duoscore.view`                                                              |
| `setViewSetting(setting)`                                                                            | Re-resolve view from `'auto'` or an explicit setting (see `resolveView`)                                                                                       |
| `setInputMethod(setting, { persist? })` / `getInputMethod()`                                         | Set input method: `'auto'` follows the view, `'jianpu'` uses `1`–`7`, `'staff'` uses `C D E F G A B`; toolbar selections persist to `duoscore.inputMethod`     |
| `getInputMethodSetting()`                                                                            | Read the configured setting (`'auto'` / `'jianpu'` / `'staff'`)                                                                                                |
| `setInputSound(enabled, { persist? })` / `isInputSoundEnabled()`                                     | Enable/disable note-input preview sound; toolbar toggle persists to `duoscore.inputSound` (default `true`)                                                     |
| `setPerformExtensions(enabled)` / `isPerformExtensionsEnabled()`                                     | Apply plugin `playback()` transformers during playback (default `true`); toolbar **Ext. playback** toggle appears when playback extensions are active          |
| `setZoom(zoom, { persist? })` / `getZoom()` / `getZoomPercent()`                                     | Zoom the editor score surface (`0.5`–`2`, `1` = 100%; Ctrl/⌘ +/−/0 shortcuts); toolbar controls persist to `duoscore.zoom`; SVG/PNG/PDF exports are unaffected |
| `setReadonly(bool)` / `isReadonly()`                                                                 | Toggle read-only mode in place                                                                                                                                 |

### Configuration

| Method                                                | Description                                                                                                                                 |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `setLanguage(setting)` / `getLanguage()`              | Explicit language forces it and hides the toolbar switch; `'auto'` resolves stored/browser language                                         |
| `setTheme(setting)` / `getTheme()`                    | Explicit theme forces it; `'auto'` resolves stored/system theme                                                                             |
| `setRate(rate)` / `getRate()`                         | Player rate + toolbar select                                                                                                                |
| `setThemeEnabled(enabled)` / `isThemeEnabled()`       | Show/enable the theme switch. When disabled, always follow OS `prefers-color-scheme` and ignore stored/manual themes (default `true`)       |
| `setLanguageEnabled(enabled)` / `isLanguageEnabled()` | Show/enable language switching. When disabled, always follow the browser/system language and ignore stored/manual language (default `true`) |
| `setWatermark(watermark)`                             | Set/clear the watermark: string, `{ text, enabled?, opacity?, fontSize?, angle?, color? }`, or `null`                                       |
| `setWatermarkEnabled(enabled)`                        | Show/hide the configured watermark without losing its text/style                                                                            |
| `getWatermark()` / `isWatermarkEnabled()`             | Read the configured watermark (with `enabled` flag) and whether it is currently visible                                                     |
| `focusScore()`                                        | Move keyboard focus to the score surface                                                                                                    |
| `getPlayer()`                                         | Underlying `ScorePlayer` (advanced use)                                                                                                     |
| `setFollowPlayback(enabled)` / `isFollowPlayback()`   | Enable/disable auto-scrolling to the active/playing note (default `true`)                                                                   |
| `importFile(file)`                                    | Import a local `.json` / `.musicxml` / `.xml` / `.mid` / `.midi` file; returns `Promise<boolean>`                                           |
| `setImportEnabled(enabled)` / `isImportEnabled()`     | Show/hide the Import button and enable/disable `importFile()` (default `true`)                                                              |
| `setExportEnabled(enabled)` / `isExportEnabled()`     | Show/hide the Export menu and enable/disable browser download methods (default `true`)                                                      |
| `scrollToNote(noteIndex, behavior?)`                  | Scroll a note into view (`'smooth'` default or `'auto'`)                                                                                    |
| `setExternalPlayhead(state, options?)`                | Drive highlight/scroll from an external source: `{ beat }`, `{ seconds }`, `{ noteIndex }`, `{ playing: false }` or `null`                  |
| `attachAudioElement(media, options?)`                 | Bind an `<audio>` / `<video>` element; auto-highlight and scroll from `currentTime`; returns cleanup                                        |
| `detachAudioElement()`                                | Detach the currently bound external media element                                                                                           |

Editor extensions can register toolbar actions, panels and styles, render SVG overlays through `render(context)`, and mutate the score with undo/redo through `api.updateScore()` / `api.executeCommand()`. Runtime methods `registerExtension(extension)` (returns an idempotent uninstall function), `unregisterExtension(id)` and `getExtensions()` add/remove extensions without recreating the editor; active render overlays are included automatically in SVG/PNG/PDF exports. Extension data lives in `Score.extensions` / `Track.extensions` / `Note.extensions`; see the [Extensions & `Score.extensions` guide](../guide/extensions) for the complete API, plugin manager and data specification. Extension failures emit `extensionError` (`{ extensionId, phase, error }`) and `onExtensionError`.

The watermark is rendered behind the score (above the background) in both views and is carried into SVG/PNG/PDF exports and live preview. Passing `watermark: { text: 'Draft', enabled: false }` stores the watermark hidden; call `setWatermarkEnabled(true)` to reveal it. The toolbar export menu is unaffected and remains available in read-only mode.

When `themeEnabled: false`, `setTheme()` is ignored while disabled, the theme switch is hidden, and the editor tracks system `prefers-color-scheme` changes live. When `languageEnabled: false`, `setLanguage()` is ignored while disabled, the language switch is hidden, and the editor tracks browser/system language changes (`languagechange`). Re-enabling either feature restores the configured/stored setting.

### Transport

| Method                                | Description                                   |
| ------------------------------------- | --------------------------------------------- |
| `play(fromNoteIndex?)`                | Start/resume; optionally seek to a note first |
| `pause()` / `stop()` / `togglePlay()` | Transport controls                            |
| `playFromNote(index)`                 | Seek to a note and start playing              |

### Selection & loop

| Method                                         | Description                                                                       |
| ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `setLoopRange(start, end)`                     | Select notes `[start, end)` and enable looping                                    |
| `clearLoop()`                                  | Disable looping but keep the selection highlight                                  |
| `getLoop()`                                    | `{ start, end } \| null` — active loop range in note indices                      |
| `getSelection()` / `setSelection(sel \| null)` | Read/write `{ trackIndex, start, end }`; setting a selection also enables looping |
| `clearSelection()`                             | Remove selection and looping                                                      |

### History

`undo()` / `redo()` — undo/redo through the `History` stack. Also exposed as toolbar buttons and `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z`.

### Lifecycle

`destroy()` — stops playback, disconnects observers/listeners and removes the mounted DOM and shadow style.

## Events

```ts
const off = editor.on('change', (score) => save(score));
off();

editor.on('selectionChange', (selection) => {}); // Selection | null
editor.on('play', () => {});
editor.on('pause', () => {});
editor.on('stop', () => {});
editor.on('end', () => {});
editor.on('loop', (iteration) => {});
editor.on('playStateChange', (playing) => {});
editor.on('loopChange', (range) => {}); // { start, end } | null
editor.on('viewChange', (view) => {});
editor.on('themeChange', (theme) => {});
editor.on('languageChange', (lang) => {});
editor.on('cursorChange', (cursor) => {}); // editing insertion index
editor.on('playhead', (noteIndex) => {}); // playback note index | null
editor.on('rateChange', (rate) => {});
```

The callback options in `createEditor` (`onChange`, `onSelectionChange`, `onPlayStateChange`, `onThemeChange`, `onLanguageChange`) fire in addition to `on(...)` listeners.

## External audio / instrument sync

When an external instrument source or backing audio plays independently of the built-in player, drive the score highlight and auto-scroll with `attachAudioElement` or `setExternalPlayhead`:

```ts
const audio = document.querySelector('audio')!;
const detach = editor.attachAudioElement(audio, {
  offsetSeconds: 1.5, // optional: audio time where score beat 0 begins
  tempo: 96, // optional: external tempo in BPM (defaults to score.tempo)
});

// Later: stop following and clear the highlight.
detach();

// Or push positions from a custom clock / external instrument:
editor.setExternalPlayhead({ beat: 12.5 });
editor.setExternalPlayhead({ seconds: 8.4 });
editor.setExternalPlayhead({ noteIndex: 4 });
editor.setExternalPlayhead({ playing: false }); // pause/stop -> clear highlight

// Auto-scroll follows playback by default; can be toggled or triggered manually.
editor.setFollowPlayback(false);
editor.scrollToNote(4, 'smooth');
```

- The mapped note receives the `.is-playing` highlight and emits the `playhead` event; `followPlayback` (default `true`) scrolls it into view with `block: 'nearest'` only when the note changes.
- Starting external playback pauses the internal `ScorePlayer`; starting the internal player/`togglePlay` pauses an attached external media element.
- `attachAudioElement` listens to `play`/`pause`/`ended`/`seeked` and polls via `requestAnimationFrame` while playing; call the returned function (or `detachAudioElement()`) when unmounting.

## Editing behaviour

### Keyboard shortcuts

Handled when focus is inside the editor (score surface):

Input method defaults to `auto`, which follows the active view: **Staff** view uses letter names `C D E F G A B`, **Jianpu** view uses scale degrees `1`–`7`. Use the toolbar **Input / 输入法** selector (`Auto` / `Jianpu` / `Staff`, persisted as `duoscore.inputMethod`) or `setInputMethod()` to override it in either view.

| Key                                            | Action                                                                                                                                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1`–`7`                                        | Jianpu input method: insert scale degree in the current key                                                                                                                                                   |
| `C D E F G A B`                                | Staff input method: insert natural note by letter name (`C4 = 60`, `D4 = 62` … `B4 = 71`); octave follows `↑` / `↓` and the active note                                                                       |
| `0`                                            | Insert rest                                                                                                                                                                                                   |
| `.`                                            | Toggle dot on the active note (`cursor - 1`); with no active note toggles the dot for the next input                                                                                                          |
| `←` / `→`                                      | Move insertion cursor                                                                                                                                                                                         |
| `↑` / `↓`                                      | Shift active note octave ±1 (updates the input octave); also the **Higher / Lower** toolbar buttons (disabled when no pitched note is active)                                                                 |
| `-` / `_` and `=` / `+`                        | Shorter / longer duration for subsequently inserted notes (whole → half → quarter → eighth → sixteenth)                                                                                                       |
| `Backspace`                                    | Delete selection, else delete the note before the cursor                                                                                                                                                      |
| `Delete`                                       | Delete selection, else delete the note at the cursor                                                                                                                                                          |
| `T`                                            | Toggle tie on the active note                                                                                                                                                                                 |
| `#`                                            | Toggle sharp (♯ / 升号 accidental) on the active note; raises/lowers by one semitone and renders `#` before the jianpu digit and on the staff                                                                 |
| `G`                                            | Jianpu input method: toggle a grace note (倚音 / 和弦音记号) on the active note using the selected grace degree; in staff input mode press `Shift+G` (or use the toolbar), since plain `G` inserts the note G |
| `L`                                            | Focus the lyric input; `Enter` commits and moves to the next note, `Escape` returns to the score                                                                                                              |
| `Space`                                        | Play / pause                                                                                                                                                                                                  |
| `Escape`                                       | Clear selection                                                                                                                                                                                               |
| `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl/Cmd+Y` | Undo / redo                                                                                                                                                                                                   |
| `Ctrl/Cmd+C`, `Ctrl/Cmd+V`                     | Copy active note or selection; paste at cursor                                                                                                                                                                |
| `Ctrl/Cmd+A`                                   | Select all notes (enables loop)                                                                                                                                                                               |

Keyboard editing shortcuts are disabled in `readonly` mode; transport shortcuts, click-to-seek and drag selection remain active.

### Pointer interaction

- **Click a note** — seek the player to that note and make it the active note (cursor = index + 1) in edit mode.
- **Drag across notes** — select the range and enable looping (emits `selectionChange`, `loopChange`). Works in read-only mode.
- **Shift + click / Shift + ←→** — select a contiguous range from the anchor note. **Ctrl/Cmd + click** — toggle individual notes for a non-contiguous multi-selection (stored as `selection.indices`; loop button is disabled while the selection is non-contiguous).
- **Copy / Paste** — toolbar buttons or `Ctrl/Cmd+C` / `Ctrl/Cmd+V` copy all selected notes (or the active note) with lyrics/ties/durations and insert them at the cursor; `Delete`/`Backspace` removes the selection as one undo step. `getSelectedIndices()` returns the flat list of selected note indices.
- **Double-click a note** — select its whole measure for looping.
- **Click empty score space** — clear the selection.
- **Toolbar** — the first row contains **Title** and **Author** inputs for `score.title` and `score.composer`; edits update the score header live, are coalesced for undo, and are trimmed on blur (hidden in `readonly` mode). Below them: play/pause, stop, loop, speed (`0.5×`–`2×`), key (`1=C` …), meter, tempo, next-note duration, dot, rest, tie, sharp (♯ / 升号), grace note (倚音 / 和弦音记号) + degree selector (`None` / `1`–`7`), undo/redo, copy/paste/delete, transpose ±1 semitone, lyric input, import (JSON/MusicXML/MIDI), input method selector (`Auto` / `Jianpu` / `Staff`), note-input sound toggle (`Sound`; `aria-pressed` reflects whether preview tones are enabled), view switch, theme toggle (in `auto` mode), language toggle (in `auto` mode). Inserting notes and changing pitch (sharp/octave) play a short preview tone via `ScorePlayer.previewNote()` when input sound is enabled; rests stay silent. The bottom hints switch between `1–7 note` and `C D E F G A B note` (with `G grace` vs `Shift+G grace`) according to the active input method. The **Sharp / 升号** button and `#` shortcut toggle a sharp accidental on the active note (for example `4` → `#4`); the button shows `aria-pressed="true"` while the note is sharp and is disabled for rests or when no pitched note is active. The **Grace / 倚音** button and `G` shortcut toggle/remove a grace note using the selected degree; choosing `2`, `3`, `4`… replaces the active note's grace pitch. State is undoable and reflects in jianpu/staff views and all exports. `importEnabled: false` hides the Import button and makes `importFile()` return `false`; `exportEnabled: false` hides the Export menu and disables browser download methods (raw serialization helpers remain callable for host code). Both can be toggled at runtime with `setImportEnabled()` / `setExportEnabled()`.

### Lyric editing

The lyric input mirrors the active note's lyric. Typing executes coalesced `UpdateNoteCommand`s (`coalesceKey = lyric:track:index`), so an entire word is undone in one step. Pressing `Enter` advances the cursor to the next note while keeping the input focused for fast lyric entry.

### Playback interaction

- Editing any note or metadata pauses playback, rebuilds the timeline and resets the position.
- Selection + `loopEnabled` is forwarded to `ScorePlayer.setLoop(...)`; ties are expanded by the player.
- The playhead highlight is applied by toggling `.is-playing` on the existing `[data-note-index]` group instead of re-rendering the SVG on every note.

## Localization helpers

Also exported from `@duoscore/editor`:

```ts
import {
  createTranslator,
  resolveLanguage,
  detectBrowserLanguage,
  normalizeLanguage,
  getStoredLanguage,
  setStoredLanguage,
  LANG_STORAGE_KEY,
  BUILTIN_MESSAGES,
  SUPPORTED_LANGUAGES,
} from '@duoscore/editor';
```

See [i18n & Themes](../guide/i18n-theme).

## Theme helpers

```ts
import {
  resolveTheme,
  getSystemTheme,
  getStoredTheme,
  setStoredTheme,
  applyThemeToElement,
  watchSystemTheme,
  THEME_STORAGE_KEY,
} from '@duoscore/editor';
```

`EDITOR_CSS` is the full scoped stylesheet string if you need to inject it yourself (for example in a non-standard shadow setup).

## Styling & isolation

- In normal mode, a single `<style id="duoscore-editor-style">` is injected into `document.head`; all UI selectors are prefixed with `.ds-` and scoped under `.ds-root`, and rendered SVG classes use the `ds-` prefix too.
- With `shadow: true` (used by `<duoscore-editor>`), the stylesheet and markup live inside the host's Shadow DOM. Override brand colours via inherited `--duoscore-*` custom properties.
- Layout is responsive: the toolbar wraps, labels simplify under 560 px, and a `ResizeObserver` re-renders the SVG when the container width changes while preserving cursor/selection.
