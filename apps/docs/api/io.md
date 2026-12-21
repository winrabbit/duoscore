# @duoscore/io

Import/export helpers layered on `@duoscore/core`.

```ts
import {
  scoreFromJSON,
  scoreToJSON,
  importJSON,
  exportJSON,
  importMusicXML,
  exportMusicXML,
  exportSVG,
  exportPNG,
  validateScore,
  isScore,
  ScoreFormatError,
  io,
} from '@duoscore/io';
```

## JSON

`scoreFromJSON` / `scoreToJSON` are re-exported from `@duoscore/core` as `importJSON` / `exportJSON` aliases:

```ts
const json = exportJSON(score, true);
const parsed = importJSON(json); // throws ScoreFormatError with path on invalid data
```

## MusicXML

### `exportMusicXML(score): string`

Produces a MusicXML 4.0 `score-partwise` document:

- `work/work-title` and `identification/creator[type=composer]` when present.
- One `<part>` per track with `<part-name>`.
- `<attributes>` on the first measure of each part: `divisions = 16` (supports 32nd/64th notes exactly), key `fifths` derived from the score key, time signature, treble clef.
- Tempo as both a `<metronome>` direction and `<sound tempo="...">`.
- Notes as `<pitch><step>/<alter>/<octave>` (flat or sharp spelling chosen from the key) plus `<duration>`, `<voice>`, `<type>`, `<dot/>`, ties via `<tie>` and `<notations><tied>`, lyrics via `<lyric number="1"><text>`.
- Grace notes (`note.grace`) as `<note><grace/>...` immediately before their main note.
- Empty/padding measures become full-measure rests.

```ts
const xml = exportMusicXML(score);
```

### `importMusicXML(xml): Score`

Uses the runtime's `DOMParser` (browsers and jsdom; throws a clear error if unavailable).

- Reads part names from `part-list`, `divisions` from attributes, `key/fifths` (mapped to duoscore key offsets), `time/beats` + `beat-type`, and tempo from `sound@tempo` or `<metronome><per-minute>`.
- Converts `<pitch>` to MIDI (`(octave + 1) * 12 + step + alter`), `<rest>` to `REST`, durations to quarter-note units (`duration / divisions`).
- Reads `<lyric><text>` and attaches `<tie type="start">` as `note.tie`.
- Attaches `<grace/>` notes to the following main note as `note.grace`.
- Skips `<chord/>` notes (the flat model is monophonic per track in v0.1).
- Returns a normalized `Score` with `title` from `work-title`/`movement-title` and `composer` from `creator[type=composer]`.

```ts
const score = importMusicXML(xmlString);
```

### Limits

MusicXML support covers common single-voice melodies and multiple parts. Layout directions, voices, slurs, articulations, repeats and chord stacks are intentionally skipped in v0.1.

## MIDI

### `exportMIDI(score, options?): Uint8Array`

Writes a Standard MIDI File (format 1):

- Header `MThd` with format 1, track count and `division = 480` ticks per quarter by default (`options.ticksPerQuarter` to override).
- Track 0 contains track name, tempo meta event (`FF 51`), time signature (`FF 58`) and key signature (`FF 59`, fifths derived from `score.key`).
- Each score track becomes its own `MTrk` with a track-name meta event, acoustic grand piano program change, `noteOn`/`noteOff` events and an end-of-track event.
- Consecutive tied notes of the same pitch are merged into one sustained note.
- Trailing rests are preserved through the end-of-track timing.
- `options.playbackTransformers` accepts plugin transformers (the same shape as `EditorExtension.playback` / `PlaybackTransformer`), so ornaments, articulations, octave marks, fermatas and tremolo are written as performed events and note velocities.

```ts
const bytes = exportMIDI(score); // Uint8Array
const performed = exportMIDI(score, {
  playbackTransformers: [{ id: 'up', transform: (events) => events.map((e) => ({ ...e, pitch: e.pitch + 12 })) }],
});
const blob = new Blob([bytes], { type: 'audio/midi' });
```

### `importMIDI(data): Score`

Accepts an `ArrayBuffer`, `Uint8Array` or plain byte array and parses format 0/1 Standard MIDI Files:

- Reads tempo, time signature and key signature meta events, track names, running status, `noteOn`/`noteOff` (including velocity 0 as note-off), and skips SysEx/program/controller messages.
- Converts ticks to quarter-note durations (`delta / division`), fills gaps with rests, preserves trailing silence via the end-of-track tick, and reduces overlapping chords to a sequential monophonic line per track.
- Throws descriptive errors for invalid files (missing `MThd`, truncated VLQ, SMPTE time division).

## SVG & PNG

### `exportSVG(score, options?): string` / `exportSVGBlob(score, options?): Blob`

Standalone vector export using `@duoscore/render` with theme tokens baked into the root `<svg>`:

- Works headlessly (Node, SSR, browser) with no DOM dependency.
- Options: `view` (`'staff'` default or `'jianpu'`), `theme` (`'light'` default or `'dark'`), `width` (default 1000), `showTitle`, `showLyrics`, `padding`, `watermark`.
- Includes grace notes, lyrics, title, watermark and metadata rendered by the shared renderer. `watermark` accepts a string or `{ text, enabled?, opacity?, fontSize?, angle?, color? }`; set `enabled: false` to hide it.

```ts
const svg = exportSVG(score, { view: 'jianpu', theme: 'light' });
const blob = exportSVGBlob(score, { view: 'staff' });
```

### `exportPNG(score, options?): Promise<Uint8Array>` / `exportPNGBlob(score, options?): Promise<Blob>`

Browser-side raster export using Canvas (`document`, `Image`, `URL.createObjectURL`). Accepts all `SVGExportOptions` plus `scale` (`0.5–4`, default `2`), bakes in the selected theme/background and encodes `image/png`.

```ts
const png = await exportPNG(score, { view: 'jianpu', theme: 'light', scale: 2 });
const blob = await exportPNGBlob(score, { view: 'staff', scale: 3 });
```

## PDF

### `exportPDF(score, options?): Promise<Uint8Array>` / `exportPDFBlob(score, options?): Promise<Blob>`

Browser-side PDF export (requires Canvas):

- Renders the score SVG via `@duoscore/render` using the chosen `view` (`'staff'` default, or `'jianpu'`), injects the theme tokens (`'light'` default or `'dark'`) and rasterizes it at high resolution onto a canvas.
- Slices the image into A4 (or Letter) pages respecting margins; long scores continue across multiple PDF pages.
- Encodes each page as JPEG and assembles a PDF 1.4 document containing JPEG image XObjects.
- Options: `view`, `theme`, `width` (default 1000), `scale` (default 2), `pageSize` (`'a4' | 'letter'`), `orientation` (`'portrait' | 'landscape'`), `margin` (points, default 36), `quality` (default 0.95), `watermark`.

```ts
const bytes = await exportPDF(score, { view: 'staff', orientation: 'portrait' });
const blob = await exportPDFBlob(score, { view: 'jianpu', theme: 'light' });
```

### `buildImagePdf(pages, options): Uint8Array`

Pure byte-level PDF builder used by `exportPDF` (and useful on its own for custom raster pipelines). Takes `{ jpeg, pixelWidth, pixelHeight }[]` plus page dimensions/margin/background and returns PDF bytes without any DOM dependency.

`PDF_PAGE_SIZES` exposes the A4 and Letter point dimensions. Requires a browser environment (`document`, `Image`, Canvas, `URL.createObjectURL`) for `exportPDF`/`exportPDFBlob`; in Node/jsdom it rejects with a clear error.

## Composite helper

```ts
io.importJSON(json);
io.exportJSON(score, true);
io.importMusicXML(xml);
io.exportMusicXML(score);
io.importMIDI(bytes);
io.exportMIDI(score);
io.exportSVG(score, { view: 'jianpu' });
io.exportSVGBlob(score);
await io.exportPNG(score, { view: 'staff', scale: 2 });
await io.exportPNGBlob(score);
await io.exportPDF(score, { view: 'staff' });
await io.exportPDFBlob(score);
```

## Editor export integration

`@duoscore/editor` depends on `@duoscore/io`: the toolbar has an Export select (JSON / MusicXML / MIDI / SVG / PNG / PDF, available in read-only mode too), and the editor exposes `exportScore(format)`, `exportJSON()`, `exportMusicXML()`, `exportMIDI()`, `exportSVG()`, `exportPNG()`, `exportPDF()`, `downloadScore(format)`, `downloadSVG()`, `downloadPNG()` and `downloadPDF()`.
