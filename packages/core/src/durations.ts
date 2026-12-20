import type { Note, Score } from './model';

export const EPSILON = 1e-6;

export const DURATION_WHOLE = 4;
export const DURATION_HALF = 2;
export const DURATION_QUARTER = 1;
export const DURATION_EIGHTH = 0.5;
export const DURATION_SIXTEENTH = 0.25;
export const DURATION_THIRTY_SECOND = 0.125;

export interface DurationChoice {
  id: 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';
  value: number;
}

export const DURATION_CHOICES: DurationChoice[] = [
  { id: 'whole', value: DURATION_WHOLE },
  { id: 'half', value: DURATION_HALF },
  { id: 'quarter', value: DURATION_QUARTER },
  { id: 'eighth', value: DURATION_EIGHTH },
  { id: 'sixteenth', value: DURATION_SIXTEENTH },
];

/** Length of one measure in quarter-note units. */
export function measureCapacity(timeSignature: [number, number]): number {
  const [num, den] = timeSignature;
  return (num * 4) / den;
}

export function measureCapacityFromScore(score: Pick<Score, 'timeSignature'>): number {
  return measureCapacity(score.timeSignature);
}

export function totalBeats(notes: Note[]): number {
  let total = 0;
  for (const note of notes) total += note.duration;
  return total;
}

/** Start time of every note in quarter-note beats. */
export function noteStartBeats(notes: Note[]): number[] {
  const starts: number[] = [];
  let cursor = 0;
  for (const note of notes) {
    starts.push(cursor);
    cursor += note.duration;
  }
  return starts;
}

export function noteEndBeats(notes: Note[]): number[] {
  let cursor = 0;
  return notes.map((note) => {
    cursor += note.duration;
    return cursor;
  });
}

export interface MeasureNote {
  note: Note;
  /** Global note index in the track. */
  index: number;
  /** Offset inside the measure, in quarter beats. */
  offset: number;
  /** Start time in the measure, in quarter beats. */
  startBeat: number;
  endBeat: number;
}

export interface Measure {
  index: number;
  capacity: number;
  notes: MeasureNote[];
  startBeat: number;
  endBeat: number;
}

/**
 * Derive measures from a flat note list. Barlines are never stored in the model.
 * A note is assigned to the measure where it starts.
 */
export function splitMeasures(notes: Note[], capacity: number): Measure[] {
  if (capacity <= 0) capacity = 4;
  const measures: Measure[] = [];
  let beat = 0;

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const measureIndex = Math.floor((beat + EPSILON) / capacity);
    while (measures.length <= measureIndex) {
      const index = measures.length;
      measures.push({
        index,
        capacity,
        notes: [],
        startBeat: index * capacity,
        endBeat: (index + 1) * capacity,
      });
    }
    const measure = measures[measureIndex];
    measure.notes.push({
      note,
      index: i,
      offset: beat - measure.startBeat,
      startBeat: beat,
      endBeat: beat + note.duration,
    });
    beat += note.duration;
  }

  // Remove trailing empty measures that may be produced by notes crossing barlines.
  while (measures.length > 0 && measures[measures.length - 1].notes.length === 0) {
    measures.pop();
  }
  return measures;
}

export interface DurationDisplay {
  /** Undotted base duration value. */
  base: number;
  dotted: boolean;
  /** Number of underlines in jianpu (0-4). */
  underlines: number;
  /** Whether the note is shorter than a quarter note. */
  short: boolean;
}

const BASE_DURATIONS = [4, 2, 1, 0.5, 0.25, 0.125, 0.0625];

export function getDurationDisplay(duration: number): DurationDisplay {
  let base = duration;
  let dotted = false;
  for (const candidate of BASE_DURATIONS) {
    if (Math.abs(duration - candidate) < EPSILON) {
      base = candidate;
      dotted = false;
      break;
    }
    if (Math.abs(duration - candidate * 1.5) < EPSILON) {
      base = candidate;
      dotted = true;
      break;
    }
  }
  const short = base < 1 - EPSILON;
  let underlines = 0;
  if (short) {
    // 0.5 -> 1 line, 0.25 -> 2 lines, 0.125 -> 3 lines, 0.0625 -> 4 lines
    underlines = Math.max(1, Math.min(4, Math.round(Math.log2(1 / base))));
  }
  return { base, dotted, underlines, short };
}

export function isDottedDuration(duration: number): boolean {
  return getDurationDisplay(duration).dotted;
}

/**
 * Number of jianpu extension dashes (增时线) that follow a note digit.
 * Quarter = 1 beat (no dash), half = 1 dash (`X -`), dotted half = 2 dashes
 * (`X - -`), whole = 3 dashes (`X - - -`), and so on.
 */
export function getExtensionDashes(duration: number): number {
  if (duration < 2 - EPSILON) return 0;
  if (Math.abs(duration - Math.round(duration)) < EPSILON) {
    return Math.max(0, Math.round(duration) - 1);
  }
  return Math.max(0, Math.floor(duration + EPSILON) - 1);
}

/** Toggle an augmentation dot: quarter <-> dotted quarter. */
export function toggleDot(duration: number): number {
  const display = getDurationDisplay(duration);
  if (display.dotted) return normalizeDuration(display.base);
  return normalizeDuration(duration * 1.5);
}

export function nextLongerDuration(duration: number): number {
  const display = getDurationDisplay(duration);
  if (display.dotted) return normalizeDuration(display.base * 1.5); // already max dotted form
  const index = BASE_DURATIONS.indexOf(display.base);
  if (index > 0) return BASE_DURATIONS[index - 1];
  return duration;
}

export function nextShorterDuration(duration: number): number {
  const display = getDurationDisplay(duration);
  if (display.dotted) return normalizeDuration(display.base);
  const index = BASE_DURATIONS.indexOf(display.base);
  if (index >= 0 && index < BASE_DURATIONS.length - 1) return BASE_DURATIONS[index + 1];
  return duration;
}

/** Note index covering the given beat, or null in a gap / out of range. */
export function noteIndexAtBeat(notes: Note[], beat: number): number | null {
  let cursor = 0;
  for (let i = 0; i < notes.length; i++) {
    const end = cursor + notes[i].duration;
    if (beat >= cursor - EPSILON && beat < end - EPSILON) return i;
    cursor = end;
  }
  return null;
}

/** Beat position of the start of a note index. */
export function beatOfNote(notes: Note[], index: number): number {
  let cursor = 0;
  for (let i = 0; i < index && i < notes.length; i++) cursor += notes[i].duration;
  return cursor;
}

function normalizeDuration(value: number): number {
  const snapped = Math.round(value * 64) / 64;
  return snapped > 0 ? snapped : 1;
}
