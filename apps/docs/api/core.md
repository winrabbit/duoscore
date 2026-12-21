# @duoscore/core

Framework-free data model, commands, history and music-theory helpers. No DOM dependencies, safe in Node and SSR.

```ts
import { createEmptyScore, createNote, createRest, createDemoScore, buildDemoScore, REST } from '@duoscore/core';
```

## Model

### `Score`, `Track`, `Note`, `Selection`

See the [data model guide](../guide/data-model) for the full shape and semantics.

### Factories

| Function                                                      | Description                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------- |
| `createEmptyScore(partial?)`                                  | Returns a normalized score with one empty `Melody` track      |
| `createNote(pitch, duration, extra?)`                         | Creates a note, accepting `{ lyric, tie, grace, extensions }` |
| `createRest(duration)`                                        | Creates a rest note (`pitch = REST`)                          |
| `createTrack(name?, notes?)`                                  | Creates a cloned track                                        |
| `cloneNote(note)` / `cloneTrack(track)` / `cloneScore(score)` | Deep clones                                                   |
| `normalizeKey(key)`                                           | Wraps any integer into `0..11`                                |
| `normalizeTimeSignature(ts)`                                  | Clamps to a valid `[num, den]`                                |
| `normalizeTempo(bpm)`                                         | Clamps to `20..400`                                           |
| `normalizePitch(pitch)`                                       | Rounds into `0..127` or keeps `REST`                          |
| `normalizeDuration(duration)`                                 | Snaps to 1/64 quarter resolution, rejects `<= 0`              |

Constants: `REST` (`-1`), `SCORE_FORMAT_VERSION`, `DEFAULT_TEMPO` (`100`), `MIN_TEMPO`, `MAX_TEMPO`.

Demo helpers: `buildDemoScore(key, sequence, options?)` builds a score from `{ degree, octave?, duration?, lyric?, tie? }` items; `createDemoScore()` returns the built-in public-domain _Ode to Joy_ excerpt (8 measures, 30 notes, 4/4, C major, tempo 96).

## Extension data

`Score.extensions`, `Track.extensions` and `Note.extensions` preserve namespaced extension records (`{ version, data, meta? }`) through validation, cloning and JSON round-trips. Helpers: `validateExtensionMap`, `validateExtensionRecord`, `validateJson`, `isValidExtensionNamespace`, `getExtensionRecord`, `getExtensionData`, `setExtension`, `deleteExtension`, `listExtensionNamespaces`, `cloneExtensionMap`, `ExtensionFormatError`. See the [Extensions & `Score.extensions` guide](../guide/extensions) for the full data specification.

## Durations & measures

```ts
import {
  measureCapacity,
  splitMeasures,
  getDurationDisplay,
  getExtensionDashes,
  toggleDot,
  nextLongerDuration,
  nextShorterDuration,
  noteStartBeats,
  noteEndBeats,
  totalBeats,
  noteIndexAtBeat,
  beatOfNote,
  DURATION_CHOICES,
} from '@duoscore/core';
```

| Function                                        | Returns                                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `measureCapacity([num, den])`                   | Measure length in quarter units: `(num * 4) / den`                                                                                   |
| `splitMeasures(notes, capacity)`                | `Measure[]`, each `{ index, capacity, notes, startBeat, endBeat }` where each entry is `{ note, index, offset, startBeat, endBeat }` |
| `getDurationDisplay(duration)`                  | `{ base, dotted, underlines, short }`                                                                                                |
| `getExtensionDashes(duration)`                  | Number of jianpu extension dashes (增时线): half = 1, dotted half = 2, whole = 3                                                     |
| `toggleDot(duration)`                           | Toggles `×1.5` / `÷1.5`                                                                                                              |
| `nextLongerDuration` / `nextShorterDuration`    | Steps through base durations (whole ↔ 64th)                                                                                          |
| `totalBeats(notes)`                             | Sum of durations                                                                                                                     |
| `noteStartBeats(notes)` / `noteEndBeats(notes)` | Start/end beat arrays                                                                                                                |
| `noteIndexAtBeat(notes, beat)`                  | Index covering a beat, or `null`                                                                                                     |
| `beatOfNote(notes, index)`                      | Start beat of a note index                                                                                                           |
| `DURATION_CHOICES`                              | `[{ id, value }]` for whole → sixteenth                                                                                              |

Constants: `DURATION_WHOLE` (4), `DURATION_HALF` (2), `DURATION_QUARTER` (1), `DURATION_EIGHTH` (0.5), `DURATION_SIXTEENTH` (0.25), `DURATION_THIRTY_SECOND` (0.125), `EPSILON`.

## Pitch & key

```ts
import {
  pitchFromDegree,
  degreeFromPitch,
  keyName,
  degreeLabel,
  pitchName,
  midiToFrequency,
  transposePitch,
  transposeScore,
  transposeScoreInPlace,
  KEY_NAMES,
  KEY_CHOICES,
  MAJOR_SCALE,
} from '@duoscore/core';
```

| Function                                                 | Description                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| `pitchFromDegree(degree, octave, key)`                   | 1–7 + relative octave + key → MIDI pitch                                 |
| `degreeFromPitch(pitch, key)`                            | → `{ degree, accidental: '' \| '#' \| 'b', octave }` or `null` for rests |
| `keyName(key)` / `degreeLabel(key)`                      | `'C'` … `'B'` / `'1=C'`                                                  |
| `pitchName(midi)`                                        | e.g. `'C4'`, `'F#5'`, `'Rest'`                                           |
| `midiToFrequency(midi)`                                  | Equal-tempered A4 = 440 Hz                                               |
| `transposePitch(pitch, semitones)`                       | Clamped semitone shift (rests unchanged)                                 |
| `transposeScore(score, { semitones?, octaves? })`        | Pure transposed clone                                                    |
| `transposeScoreInPlace(score, { semitones?, octaves? })` | Mutating variant; semitones also shift `key`                             |

## Commands

Every command implements `{ label, coalesceKey?, do(score), undo(score), mergeWith?(next) }` and mutates the given `Score`.

```ts
import {
  History,
  InsertNoteCommand,
  InsertNotesCommand,
  RemoveNoteCommand,
  RemoveRangeCommand,
  UpdateNoteCommand,
  SetKeyCommand,
  SetKeyTransposeCommand,
  SetTimeSignatureCommand,
  SetTempoCommand,
  TransposeCommand,
} from '@duoscore/core';

const history = new History(200);
history.execute(score, new InsertNoteCommand(0, score.tracks[0].notes.length, createNote(60, 1)));
history.undo(score);
history.redo(score);

history.canUndo(); // boolean
history.canRedo();
history.length;
history.state(); // { canUndo, canRedo, undoLabel, redoLabel }
history.clear();
```

- `InsertNoteCommand(trackIndex, index, note, label?)`
- `InsertNotesCommand(trackIndex, index, notes, label?)`
- `RemoveNoteCommand(trackIndex, index, label?)`
- `RemoveRangeCommand(trackIndex, start, end, label?)` — `end` exclusive
- `UpdateNoteCommand(trackIndex, index, before, after, label?, coalesceKey?)`
- `SetKeyCommand(key)` — only changes `key`
- `SetKeyTransposeCommand(key)` — changes `key` and shifts pitches so jianpu digits are preserved
- `SetTimeSignatureCommand([num, den])`
- `SetTempoCommand(bpm)`
- `UpdateMetaCommand(field, value, label?, coalesceKey?)` — edits `'title'` or `'composer'` with undo/coalescing
- `SetTitleCommand(title)` / `SetComposerCommand(composer)` — metadata conveniences (empty string clears the field)
- `TransposeCommand({ semitones?, octaves? })`

Consecutive `UpdateNoteCommand`s with the same `coalesceKey` merge in `History` (the first command's `before` is kept for undo).

## Selection helpers

```ts
clampSelection(selection, trackLength); // Selection | null
makeSelection(trackIndex, a, b); // ordered range or null if empty
selectionToLoopRange(selection); // { start, end } | null
loopRangeToSelection(trackIndex, loop);
selectionLength(selection);
selectionContains(selection, index);
```

## Serialization

```ts
import { scoreToJSON, scoreFromJSON, validateScore, isScore, ScoreFormatError } from '@duoscore/core';
```

- `scoreToJSON(score, pretty = true)` — JSON string
- `scoreFromJSON(input)` — accepts a JSON string or a plain object; validates and normalizes; throws `ScoreFormatError` with a path
- `validateScore(value)` — returns a normalized `Score` or throws
- `isScore(value)` — boolean guard
