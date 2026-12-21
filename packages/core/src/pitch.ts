import { REST, normalizeKey, type Note } from './model';

export const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11] as const;
export const KEY_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** Selectable keys ordered around the circle of fifths-ish for a friendly dropdown. */
export const KEY_CHOICES: number[] = [0, 7, 2, 9, 4, 11, 6, 1, 5, 10, 3, 8];

const LETTERS = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'] as const;
const SHARPS = ['', '#', '', '#', '', '', '#', '', '#', '', '#', ''] as const;

export function keyName(key: number): string {
  return KEY_NAMES[normalizeKey(key)];
}

export function degreeLabel(key: number): string {
  return `1=${keyName(key)}`;
}

/** MIDI pitch for a scale degree (1-7) at the given octave relative to the score key. */
export function pitchFromDegree(degree: number, octave: number, key: number): number {
  const d = Math.round(degree);
  if (d < 1 || d > 7) return REST;
  const k = normalizeKey(key);
  return 60 + k + octave * 12 + MAJOR_SCALE[d - 1];
}

export interface DegreeInfo {
  degree: number;
  accidental: '' | '#' | 'b';
  /** Octave relative to the base octave of the key (0 = no octave dots). */
  octave: number;
}

/** Convert an absolute MIDI pitch into a jianpu degree/octave in the given key. */
export function degreeFromPitch(pitch: number, key: number): DegreeInfo | null {
  if (pitch === REST) return null;
  const k = normalizeKey(key);
  const rel = pitch - 60 - k;
  const octave = Math.floor(rel / 12);
  const pc = ((rel % 12) + 12) % 12;
  switch (pc) {
    case 0:
      return { degree: 1, accidental: '', octave };
    case 1:
      return { degree: 1, accidental: '#', octave };
    case 2:
      return { degree: 2, accidental: '', octave };
    case 3:
      return { degree: 2, accidental: '#', octave };
    case 4:
      return { degree: 3, accidental: '', octave };
    case 5:
      return { degree: 4, accidental: '', octave };
    case 6:
      return { degree: 4, accidental: '#', octave };
    case 7:
      return { degree: 5, accidental: '', octave };
    case 8:
      return { degree: 5, accidental: '#', octave };
    case 9:
      return { degree: 6, accidental: '', octave };
    case 10:
      return { degree: 7, accidental: 'b', octave };
    default:
      return { degree: 7, accidental: '', octave };
  }
}

export function pitchName(midi: number): string {
  if (midi === REST) return 'Rest';
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${LETTERS[pc]}${SHARPS[pc]}${octave}`;
}

export function midiToFrequency(pitch: number): number {
  return 440 * Math.pow(2, (pitch - 69) / 12);
}

export function mod12(value: number): number {
  return ((Math.round(value) % 12) + 12) % 12;
}

export function transposePitch(pitch: number, semitones: number): number {
  if (pitch === REST) return REST;
  return Math.min(127, Math.max(0, Math.round(pitch + semitones)));
}

export interface TransposeOptions {
  semitones?: number;
  octaves?: number;
}

/**
 * Transpose a score in place.
 * Semitone transposition shifts both pitches and the key (1=X changes in jianpu,
 * digits stay the same). Octave transposition only shifts pitches.
 */
export function transposeScoreInPlace(
  score: { key: number; tracks: { notes: Note[] }[] },
  options: TransposeOptions,
): void {
  const semitones = options.semitones ?? 0;
  const octaves = options.octaves ?? 0;
  const pitchShift = semitones + octaves * 12;
  if (semitones) score.key = normalizeKey(score.key + semitones);
  if (!pitchShift) return;
  for (const track of score.tracks) {
    for (const note of track.notes) {
      if (note.pitch !== REST) note.pitch = transposePitch(note.pitch, pitchShift);
      if (note.grace && note.grace.pitch !== REST) {
        note.grace.pitch = transposePitch(note.grace.pitch, pitchShift);
      }
      if (note.spelling && octaves) {
        note.spelling.octave = Math.min(4, Math.max(-4, note.spelling.octave + octaves));
      }
    }
  }
}

export function transposeScore<T extends { key: number; tracks: { notes: Note[] }[] }>(
  score: T,
  options: TransposeOptions,
): T {
  const copy = structuredCloneSafe(score);
  transposeScoreInPlace(copy, options);
  return copy;
}

function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
