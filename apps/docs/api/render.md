# @duoscore/render

Pure-function layout and SVG rendering for both views. No DOM or framework dependency — works in browsers and server-side rendering.

```ts
import { render, renderScore, renderWithLayout } from '@duoscore/render';
```

## Entry points

```ts
// Primary API from the PRD: render(score, view) -> SVG string
const jianpuSvg: string = render(score, 'jianpu');

// Or with options
const staffSvg = render(score, 'staff', { width: 720, showLyrics: false });
const same = render(score, { view: 'jianpu', width: 720 });

// Explicit score renderer
const svg = renderScore(score, { view: 'jianpu', width: 960 });

// Also returns note and measure layout boxes
const { result, notes, measures } = renderWithLayout(score, { view: 'staff', width: 960 });
```

| Function                                                         | Returns                                                               |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| `render(score, viewOrOptions?, options?)`                        | SVG string                                                            |
| `renderScore(score, options?)`                                   | SVG string                                                            |
| `renderWithLayout(score, options?)`                              | `{ result: RenderedScore, notes: NoteBox[], measures: MeasureBox[] }` |
| `renderToResult(score, options?)`                                | `RenderedScore`                                                       |
| `layoutJianpu(score, options?)` / `layoutStaff(score, options?)` | `RenderLayout`                                                        |
| `renderJianpu(score, options?)` / `renderStaff(score, options?)` | `RenderedScore`                                                       |

## `RenderOptions`

| Option         | Type                  | Default    | Description                                               |
| -------------- | --------------------- | ---------- | --------------------------------------------------------- |
| `view`         | `'jianpu' \| 'staff'` | `'jianpu'` | Notation view                                             |
| `width`        | `number`              | `900`      | Layout width in CSS pixels; SVG scales to fit             |
| `showLyrics`   | `boolean`             | `true`     | Render lyrics under notes (row height grows when present) |
| `showTitle`    | `boolean`             | `true`     | Render `score.title` when present                         |
| `hideHeader`   | `boolean`             | `false`    | Hide the `1=X`, meter and tempo meta row                  |
| `cursor`       | `number \| null`      | `null`     | Insertion caret position `0..notes.length`                |
| `activeNote`   | `number \| null`      | `null`     | Adds `is-active` to a note group                          |
| `selection`    | `Selection \| null`   | `null`     | Adds `is-selected` to notes in `[start, end)` on track 0  |
| `playingIndex` | `number \| null`      | `null`     | Adds `is-playing` to a note group                         |
| `padding`      | `number`              | `28`       | Horizontal page padding                                   |
| `className`    | `string`              | —          | Extra class on the root `<svg class="ds-svg ...">`        |
| `extensions`   | `RenderExtension[]`   | —          | SVG overlay renderers appended after core notation        |

`RenderedScore` is `{ svg, width, height, view }`. `RenderExtension` receives `{ score, view, width, height, notes, measures, options, extension }` where `extension` is `score.extensions[extension.id]`, and returns SVG markup wrapped in `.ds-extension-layer[data-extension]`; throwing renderers are isolated. See the [Extensions guide](../guide/extensions).

## Jianpu view

- Printed-style header: large key letter (`1=C`), stacked fraction time signature, composer aligned top-right and a subtle tempo marking. `showTitle` renders the title above it.
- Digits `1–7` and rest `0` (rests use a muted fill), with chromatic accidentals (`#` / `b`) when a pitch falls outside the key's major scale.
- Extension dashes (增时线) for long notes: half = `X -`, dotted half = `X - -`, whole = `X - - -` (`getExtensionDashes(duration)`), including the matching width in layout and hit targets.
- Octave dots above/below (up to three dots each way).
- Augmentation dots to the right of digits for dotted values shorter than a half note (for example dotted quarter `2.`).
- Reduction underlines (减时线) derived from `getDurationDisplay`: eighth = 1 line, sixteenth = 2, thirty-second = 3, sixty-fourth = 4. Contiguous short notes inside the same beat group are joined into continuous lines; compound meters (`6/8`, `3/8`) group by dotted-quarter beats.
- Selection is drawn as one continuous band per system spanning the selected notes (and their extension dashes); note groups also carry `is-selected`.
- Ties rendered as curves above notes, with continuation marks across system breaks.
- Derived barlines for every measure, with a double bar at the end, and automatic system wrapping that stretches full rows while capping a short final row.
- Each note is a `<g class="ds-note-group" data-note-index="i" data-measure-index="m" data-beat="b">` containing:
  - `.ds-note-bg` (highlighted by `is-selected` / `is-active` / `is-playing` classes),
  - `.ds-digit`, `.ds-dot`, `.ds-octave-dot`, `.ds-accidental`, `.ds-lyric`,
  - `.ds-note-hit` transparent rectangle for reliable pointer hit testing.

## Staff view

- Uses the same printed-style header as jianpu (large `1=X` key letter, stacked fraction time signature, composer top-right, subtle tempo) and the same continuous selection band per system.
- Five-line systems with treble clef glyph, key signature accidentals, time signature, barlines and final double bar.
- Note heads (filled/open), stems with automatic up/down direction, legged ledger lines, accidentals for notes outside the key, flags for unbeamed single short notes and beams for grouped eighths/sixteenths.
- Rests for whole, half and shorter values; augmentation dots; ties above/below; lyrics aligned under notes.
- Same `data-note-index` / `ds-note-group` highlight contract as the jianpu view, so the editor can switch views without changing cursor or selection indices.

## Styling & theme tokens

The root element is `<svg class="ds-svg" ...>` with an embedded `<style>` that:

- defines internal `--_ds-*` variables resolving in priority order: host `--duoscore-*` variable → editor-provided `--ds-theme-*` → built-in light/dark fallback;
- falls back to `prefers-color-scheme: dark` for standalone SVGs;
- styles `.ds-note-bg` opacity/colour for `.is-selected`, `.is-active`, `.is-playing`.

Exports:

- `LIGHT_TOKENS`, `DARK_TOKENS` — token maps;
- `DUOSCORE_THEME_CSS` — CSS variable declarations for `html[data-duoscore-theme="light|dark"]` (host pages);
- `themeFallbackCss(selectorPrefix = '.ds-root')` — internal fallback variables (`--ds-theme-*`) used by the editor;
- `tokensToCss(selector, tokens)`;
- helpers `escapeXml`, `estimateTextWidth`, `DEFAULT_WIDTH`, `DEFAULT_PADDING`, `FONT_STACK`, `MUSIC_FONT_STACK`.

## Exporting

Because output is a standalone SVG string, you can download it directly or rasterize it in a browser:

```ts
const svg = render(editor.getScore(), 'jianpu', { width: 1200 });

const blob = new Blob([svg], { type: 'image/svg+xml' });
const img = new Image();
img.src = URL.createObjectURL(blob);
img.onload = () => {
  const canvas = document.createElement('canvas');
  canvas.width = img.width * 2;
  canvas.height = img.height * 2;
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((png) => {
    /* download png */
  }, 'image/png');
};
```

For printing, open the SVG in a new window or inject it into a print stylesheet; the SVG includes its background rectangle and current theme tokens.
