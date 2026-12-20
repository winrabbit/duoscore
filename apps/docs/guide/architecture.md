# Architecture

DuoScore is built around four principles:

1. **One data model.** Staff notation and numbered notation (jianpu) are two views over the same `Score`. Transposition, note splitting, durations and looping only exist once.
2. **No framework in the core.** Rendering is a pure function returning an SVG string; the editor manipulates the DOM with typed TypeScript. Framework bindings are separate packages.
3. **Everything reversible is a command.** Edits go through the `Command` pattern and a `History` stack, which makes undo/redo and coalescing straightforward and testable.
4. **Integration is configuration.** Language, theme, read-only mode and callbacks are instance options; host apps never have to inherit defaults.

## Package graph

```text
@duoscore/core          @duoscore/render (SVG strings)
      │                      │
      ├──── @duoscore/player  │
      │            │         │
      └──────── @duoscore/editor (DOM controller + i18n + theme)
                   │   │
                   │   └── @duoscore/embed (Web Component + IIFE)
                   │
                   └── @duoscore/react

@duoscore/io (MusicXML / JSON helpers, depends on core)
```

| Package            | Runtime                  | Responsibilities                                                                                                                                     |
| ------------------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@duoscore/core`   | framework-free, DOM-free | `Score` / `Track` / `Note`, duration math, key & scale-degree mapping, `Command` classes, `History`, selection helpers, JSON validation, demo scores |
| `@duoscore/render` | pure, SSR-safe           | Layout and SVG output for `jianpu` and `staff`, note hit targets (`data-note-index`), selection/cursor/playhead classes, CSS variable theme tokens   |
| `@duoscore/player` | browser Web Audio        | `buildTimeline`, tie merging, loop range expansion, AudioContext-based lookahead scheduler, pluggable `InstrumentSource`, default `WebAudioSynth`    |
| `@duoscore/editor` | browser DOM              | Toolbar, score surface, keyboard and pointer input, selection dragging, player wiring, i18n catalogues, theme resolution, `localStorage` preferences |
| `@duoscore/io`     | pure (+ `DOMParser`)     | MusicXML 4.0 export/import, JSON re-exports                                                                                                          |
| `@duoscore/embed`  | browser custom elements  | `<duoscore-editor>` element with attributes, methods and bubbling CustomEvents; single-file IIFE build                                               |
| `@duoscore/react`  | React 18+                | `DuoScore` component, imperative ref API, prop synchronization                                                                                       |

## Rendering pipeline

`render(score, 'jianpu')` is a pure function with no browser globals:

```ts
const svg: string = render(score, 'jianpu', { width: 900 });
```

Internally the renderer:

1. Derives measures from the flat note list using `splitMeasures(notes, measureCapacity(timeSignature))`.
2. Computes intrinsic cell and measure widths from note durations and lyric lengths.
3. Packs measures into systems that fit `width`, stretching full rows proportionally.
4. Emits SVG: background, header meta (`1=X`, meter, tempo), barlines, underlines (jianpu) or staff/stems/beams (staff), ties, notes with `data-note-index`, lyrics and the cursor caret.

The editor uses the same renderer, passing `cursor`, `activeNote`, and `selection` options. During playback it toggles `.is-playing` on the existing note group instead of re-rendering the SVG, which keeps the playhead cheap even on long scores.

## Playback pipeline

1. `buildTimeline(score)` converts notes to beat positions (`quarter = 1`) and merges tied notes of the same pitch into single sounding events.
2. `ScorePlayer` opens an `AudioContext` lazily on `play()` and asks the `InstrumentSource` to schedule `noteOn(pitch, when, durationSeconds)`.
3. A 25 ms interval schedules events inside a 200 ms lookahead window using `AudioContext.currentTime` as the clock. No `setTimeout` chains are used for notes.
4. `requestAnimationFrame` derives the visible beat and current note index from the same clock, emitting `cursor` events only when the note changes.
5. Loop ranges are given as note indices, expanded across tie chains, converted to beat intervals, and mapped into monotonic occurrence positions so scheduling wraps seamlessly at the loop boundary.
6. Pause, seek and rate changes cancel scheduled voices and restart the segment from the current beat.

## Editor state machine

`DuoScoreEditor` keeps:

- `score` — the single mutable model (only commands mutate it).
- `cursor` — an insertion point `0..notes.length`; the active note is `cursor - 1`.
- `selection` — `{ trackIndex, start, end }` (end exclusive) used for both highlighting and loop range.
- `loopEnabled` — whether the player should loop the selection.
- `history` — undo/redo stack.
- `player` — `ScorePlayer` instance.

Every edit executes a command, stops playback if needed, rebuilds the player timeline, syncs the loop range, re-renders the SVG and emits `change`. Structural edits clear the selection to avoid stale indices.

## Build and distribution

- TypeScript 5 strict mode, `tsup` emits ESM + CJS + `.d.ts` per package.
- `@duoscore/embed` additionally builds `dist/duoscore.min.js` (IIFE, global `DuoScore`) with all `@duoscore/*` code bundled; it is minified and registers `<duoscore-editor>` on load.
- The landing app is Vite + React; the docs site is VitePress. Both reuse the library's i18n/theme helpers and design tokens.
- Tests use Vitest (model, render snapshots/structure, scheduler with a fake AudioContext, editor DOM behaviour, React and embed lifecycle).

## Deliberate scope limits

- No optical music recognition (OMR).
- No live MIDI recording input.
- No tablature.
- Notes are a flat per-track list without stored barlines or chords; measures are always derived.
- Staff engraving is intentionally lightweight; jianpu is the primary v0.1 editing surface.
