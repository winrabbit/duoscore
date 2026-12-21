# Data model

Everything in DuoScore reads and writes one small JSON-serializable structure. Barlines, underlines and staff spacing are never stored — they are derived from durations and the time signature.

## Types

```ts
interface Score {
  key: number; // semitone offset, 1=C is key = 0
  timeSignature: [number, number];
  tempo: number; // BPM, quarter-note beat
  tracks: Track[];
  title?: string;
  composer?: string;
  extensions?: ExtensionMap; // namespaced extension data, see Extensions guide
}

interface Track {
  name: string;
  notes: Note[]; // flat array; barlines are derived
  extensions?: ExtensionMap;
}

interface GraceNote {
  pitch: number; // MIDI pitch of the grace / appoggiatura note
  duration?: number; // optional playback/export hint in quarter units (default 0.25)
}

interface Note {
  pitch: number; // MIDI pitch, 60 = C4, or REST (-1)
  duration: number; // quarter note = 1; dotted quarter = 1.5
  lyric?: string;
  tie?: boolean; // extends into the next note
  grace?: GraceNote; // 倚音 / grace note played before this note
  spelling?: { degree: number; accidental: '' | '#' | 'b' | '##' | 'bb' | 'n'; octave: number }; // explicit pitch spelling
  extensions?: ExtensionMap; // namespaced extension data preserved by the base model
}

const REST = -1;
```

`grace` attaches a small ornamental note to the main note without consuming measure time. In jianpu it renders as a small raised digit with double underlines and a curved hook; in staff notation it renders as a small slashed grace note. It is included in SVG/PNG/PDF export, MusicXML (`<grace/>`), MIDI and playback; `transposeScore` transposes both main and grace pitches.

### Key

`key` is a semitone offset from C major, normalized into `0..11`:

| key | Jianpu | Key signature |
| --- | ------ | ------------- |
| 0   | `1=C`  | C major       |
| 2   | `1=D`  | D major       |
| 5   | `1=F`  | F major       |
| 7   | `1=G`  | G major       |
| 10  | `1=Bb` | Bb major      |

Scale degree 1 at relative octave 0 maps to MIDI `60 + key`:

```ts
pitchFromDegree(1, 0, 0); // 60 (C4)
pitchFromDegree(1, 0, 7); // 67 (G4)
pitchFromDegree(7, 0, 7); // 78 (F#5)
```

`degreeFromPitch(pitch, key)` converts back to `{ degree, accidental, octave }`. `accidental` is `''`, `'#'`, or `'b'` for chromatic pitches outside the key's major scale.

## Durations

Durations are measured in quarter-note units using exact binary fractions:

| Musical value  | `duration` |
| -------------- | ---------- |
| Whole          | `4`        |
| Half           | `2`        |
| Dotted half    | `3`        |
| Quarter        | `1`        |
| Dotted quarter | `1.5`      |
| Eighth         | `0.5`      |
| Dotted eighth  | `0.75`     |
| Sixteenth      | `0.25`     |
| Thirty-second  | `0.125`    |

Helpers in `@duoscore/core`:

- `measureCapacity([num, den])` returns the length of a measure in quarter units (`(num * 4) / den`).
- `getDurationDisplay(duration)` returns `{ base, dotted, underlines, short }`, where `underlines` is the number of jianpu beams (0–4).
- `toggleDot(duration)` multiplies by `1.5` or divides by `1.5`.
- `nextLongerDuration` / `nextShorterDuration` step through base values.
- `splitMeasures(notes, capacity)` derives measures, assigning a note to the measure where it starts.
- `noteStartBeats(notes)`, `noteEndBeats(notes)`, `totalBeats(notes)`, `noteIndexAtBeat(notes, beat)` and `beatOfNote(notes, index)` support timeline logic.

## Ties

A tie is stored on the first note of the pair: `{ pitch: 62, duration: 0.5, tie: true }` is followed by a note of the same pitch. Ties can chain. The player merges consecutive tied notes of the same pitch into one sounding event, and loop ranges automatically expand so tied chains are looped as a whole.

## Selection and loop range

```ts
interface Selection {
  trackIndex: number;
  start: number; // inclusive note index
  end: number; // exclusive note index
}
```

`Selection` is the shared foundation for highlighting and loop playback. `ScorePlayer.setLoop({ start, end })` accepts the same note-index range and expands ties internally with `normalizeLoopRange`.

## Commands and undo/redo

All mutations are commands:

```ts
interface Command {
  label: string;
  coalesceKey?: string;
  do(score: Score): void;
  undo(score: Score): void;
  mergeWith?(next: Command): boolean;
}
```

Built-in commands: `InsertNoteCommand`, `InsertNotesCommand`, `RemoveNoteCommand`, `RemoveRangeCommand`, `UpdateNoteCommand`, `SetKeyCommand`, `SetKeyTransposeCommand`, `SetTimeSignatureCommand`, `SetTempoCommand`, `TransposeCommand`.

`History` executes commands, keeps undo/redo stacks (default limit 200), and coalesces consecutive `UpdateNoteCommand`s sharing a `coalesceKey` (used for lyric typing so an entire word undoes in one step).

## Transposition semantics

- `transposeScore(score, { semitones: 2 })` shifts both pitches and `key`, so jianpu digits stay the same while the sounding key changes (`1=C` → `1=D`).
- `transposeScore(score, { octaves: 1 })` only shifts pitches by 12 semitones per octave.
- `SetKeyTransposeCommand` changes the key dropdown while preserving the jianpu spelling (digits) of existing notes by shifting pitches by the key delta.

## JSON format

`scoreToJSON(score)` / `scoreFromJSON(input)` (also exported from `@duoscore/io`) serialize and validate scores. Validation throws `ScoreFormatError` with a path for invalid values (bad timing, out-of-range pitch, non-positive duration, etc.).

```json
{
  "key": 0,
  "timeSignature": [4, 4],
  "tempo": 100,
  "tracks": [
    {
      "name": "Melody",
      "notes": [
        { "pitch": 64, "duration": 1, "lyric": "Ode" },
        { "pitch": 62, "duration": 0.5, "tie": true },
        { "pitch": 62, "duration": 2 }
      ]
    }
  ]
}
```
