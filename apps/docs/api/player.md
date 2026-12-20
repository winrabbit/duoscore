# @duoscore/player

AudioContext-driven scheduler for playback, loop regions, playback rate and injectable instruments. Framework-free and testable with an injected audio context and source.

```ts
import { ScorePlayer, WebAudioSynth, createAudioContext } from '@duoscore/player';
```

## `ScorePlayer`

```ts
const player = new ScorePlayer({
  rate: 1,
  lookaheadMs: 200,
  intervalMs: 25,
  leadInMs: 40,
  // optional:
  audioContext: myAudioContext,
  source: myInstrument, // InstrumentSource instance or factory (ctx) => InstrumentSource
});

player.setScore(score);
player.setLoop({ start: 4, end: 8 }); // note indices, end exclusive; ties expand automatically
player.play(); // start / resume from position
player.play(4); // jump to note 4 and play
player.pause();
player.stop();
player.toggle();
player.seekToNote(2);
player.seekToBeat(1.5);
player.setRate(0.75); // 0.25–3 allowed; toolbar exposes 0.5×–2×
player.getRate();
player.getLoop(); // { start, end } | null (expanded note indices)
player.getLoopBeats(); // { start: beat, end: beat } | null
player.getPositionBeat();
player.getCurrentNoteIndex();
player.getDurationBeats();
player.getDurationSeconds();
player.getTimeline();
player.getScore();
player.isPlaying();
player.dispose();
```

### Scheduling model

- **Timeline:** `buildTimeline(score, trackIndex)` stores notes with `startBeat`, `endBeat`, `durationBeats` (quarter note = 1) and produces audio `events` where consecutive tied notes of the same pitch are merged into one sounding event with `durationBeats` summed.
- **Clock:** scheduling uses `AudioContext.currentTime` only. A `setInterval` every `intervalMs` (default 25 ms) schedules every event occurrence inside `[currentBeat, currentBeat + lookahead]` (default 200 ms exceeded window plus 1 ms tolerance). Notes are handed to the instrument at exact AudioContext timestamps; a small lead-in (default 60 ms in the player, 40 ms in the editor) absorbs scheduling latency.
- **Visual cursor:** `requestAnimationFrame` derives the current beat and note index from the same AudioContext clock and emits `cursor(noteIndex, beat)` only on change. Audio and highlight therefore share one time source.
- **Looping:** `setLoop({ start, end })` normalizes the range across ties with `normalizeLoopRange`, converts it to beat boundaries and schedules events modulo the loop length. Wrapping increments an iteration counter and emits `loop(iteration)`.
- **Rate changes / seek / loop changes:** scheduled voices are stopped and a new segment begins from the current beat at the new rate or position.
- **End of score:** emits `cursor(null, 0)`, `end`, and `stateChange(false)`, resetting the position to 0.

### Options

| Option         | Default                  | Description                                                        |
| -------------- | ------------------------ | ------------------------------------------------------------------ |
| `audioContext` | lazily created           | Inject an existing `AudioContext`                                  |
| `source`       | `new WebAudioSynth(ctx)` | `InstrumentSource` instance or factory `(ctx) => InstrumentSource` |
| `trackIndex`   | `0`                      | Track to play                                                      |
| `rate`         | `1`                      | Playback multiplier                                                |
| `loop`         | `null`                   | Initial `{ start, end }` note-index loop range                     |
| `lookaheadMs`  | `200`                    | Scheduling horizon                                                 |
| `intervalMs`   | `25`                     | Scheduler tick                                                     |
| `leadInMs`     | `60`                     | Delay before the first scheduled note when starting playback       |

### Events

```ts
const off = player.on('cursor', (noteIndex, beat) => {
  // noteIndex is null in gaps/stops
});
off(); // unsubscribe

player.on('play', () => {});
player.on('pause', () => {});
player.on('stop', () => {});
player.on('end', () => {});
player.on('loop', (iteration) => {});
player.on('cursor', (noteIndex, beat) => {});
player.on('stateChange', (playing) => {});
player.on('rateChange', (rate) => {});
player.on('loopChange', (range) => {});
```

Unknown/unavailable Web Audio: `play()` fails silently (no throw) if no `AudioContext` implementation exists in the environment.

### Calling `tick()`

`tick()` is public for deterministic tests. It runs one scheduling window and cursor update synchronously; normal applications rely on the internal timer.

## Instruments

```ts
interface InstrumentSource {
  noteOn(pitch: number, when: number, durationSeconds: number, velocity?: number): void;
  allNotesOff?(): void;
  dispose?(): void;
}
```

`when` and `durationSeconds` are in `AudioContext` time. `allNotesOff()` must immediately silence and cancel scheduled sounds (used by pause, stop, seek, rate change).

### Default synth

`new WebAudioSynth(ctx, { volume?: 0..1, waveform?: OscillatorType })` uses two oscillators (triangle by default + a sine one octave above) per note through a soft ADSR envelope and a master gain. Zero dependencies.

### Injecting a sampler or external instrument

```ts
const player = new ScorePlayer({
  source: (ctx) => ({
    noteOn(pitch, when, duration) {
      // forward to smplr, a SoundFont sampler, or Web MIDI output
    },
    allNotesOff() {
      // release voices
    },
  }),
});
```

## Pure timeline helpers

```ts
import {
  buildTimeline,
  expandLoopRange,
  normalizeLoopRange,
  noteIndexAtTimelineBeat,
  beatOfTimelineNote,
} from '@duoscore/player';

const timeline = buildTimeline(score);
// timeline: { notes, events, totalBeats, tempo }
```

| Function                                  | Description                                               |
| ----------------------------------------- | --------------------------------------------------------- |
| `buildTimeline(score, trackIndex?)`       | Notes + merged sounding events + totalBeats               |
| `expandLoopRange(notes, start, end)`      | Extends a note-index range backwards/forwards across ties |
| `normalizeLoopRange(notes, range)`        | Expands and returns `null` for empty ranges               |
| `noteIndexAtTimelineBeat(timeline, beat)` | Binary search for the note covering a beat                |
| `beatOfTimelineNote(timeline, index)`     | Start beat of a note index                                |

## Limitations

- One tempo per score (no tempo automation).
- Monophonic sequence per track; simultaneous chords are not modelled in v0.1.
- No built-in MIDI output — inject an `InstrumentSource` to wire one.
