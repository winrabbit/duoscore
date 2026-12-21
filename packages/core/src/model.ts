/**
 * Single source of truth data model for duoscore.
 * Staff notation and numbered notation (jianpu) are two views over the same Score.
 */

import { cloneExtensionMap, validateExtensionMap, type ExtensionMap } from './extensions';

export const REST = -1;
export const SCORE_FORMAT_VERSION = 1;
export const DEFAULT_TEMPO = 100;
export const MIN_TEMPO = 20;
export const MAX_TEMPO = 400;

/** Explicit pitch spelling (degree/accidental relative to the score key). */
export type NoteAccidental = '' | '#' | 'b' | '##' | 'bb' | 'n';

export interface NoteSpelling {
  /** Scale degree 1–7 relative to the score key. */
  degree: number;
  /** Display accidental symbol (`n` renders an explicit natural sign). */
  accidental: NoteAccidental;
  /** Octave relative to the key's base octave (same convention as jianpu octave dots). */
  octave: number;
}

export interface GraceNote {
  /** MIDI pitch (0–127) of the grace / appoggiatura note before the main note. */
  pitch: number;
  /** Optional duration hint in quarter-note units (defaults to 0.25). */
  duration?: number;
}

export interface Note {
  /** MIDI pitch (60 = C4), or REST (-1). */
  pitch: number;
  /** Duration in quarter-note units: quarter = 1, dotted quarter = 1.5. */
  duration: number;
  /** Optional lyric syllable aligned to this note. */
  lyric?: string;
  /** Tie extends this note into the following note. */
  tie?: boolean;
  /** Optional grace note (倚音 / appoggiatura) played before this note. */
  grace?: GraceNote;
  /** Optional explicit degree/accidental spelling used by renderers (e.g. pitch-mark plugins). */
  spelling?: NoteSpelling;
  /** Namespaced extension payloads preserved by the base model (see `ExtensionMap`). */
  extensions?: ExtensionMap;
}

export interface Track {
  name: string;
  /** Flat note array; barlines are derived from durations + time signature. */
  notes: Note[];
  /** Namespaced extension payloads preserved by the base model. */
  extensions?: ExtensionMap;
}

export interface Score {
  /** Key signature: semitone offset, 1=C is key = 0. */
  key: number;
  timeSignature: [number, number];
  /** Beats per minute (quarter-note beats). */
  tempo: number;
  tracks: Track[];
  title?: string;
  composer?: string;
  /** Namespaced extension payloads preserved by the base model (see `ExtensionMap`). */
  extensions?: ExtensionMap;
}

export type ViewMode = 'jianpu' | 'staff';

export interface Selection {
  trackIndex: number;
  /** Inclusive note index. */
  start: number;
  /** Exclusive note index. */
  end: number;
  /**
   * Optional explicit note indices for non-contiguous multi-selection.
   * When omitted, the selection covers every note in `[start, end)`.
   */
  indices?: number[];
}

export function normalizeGraceNote(grace: GraceNote): GraceNote {
  const pitch = grace.pitch === REST ? REST : normalizePitch(grace.pitch);
  const result: GraceNote = { pitch };
  if (grace.duration !== undefined && Number.isFinite(grace.duration) && grace.duration > 0) {
    result.duration = normalizeDuration(grace.duration);
  }
  return result;
}

export function normalizeSpelling(spelling: NoteSpelling): NoteSpelling {
  const degree = Math.min(7, Math.max(1, Math.round(Number.isFinite(spelling.degree) ? spelling.degree : 1)));
  const octave = Math.min(4, Math.max(-4, Math.round(Number.isFinite(spelling.octave) ? spelling.octave : 0)));
  const accidental: NoteAccidental = ['', '#', 'b', '##', 'bb', 'n'].includes(spelling.accidental)
    ? spelling.accidental
    : '';
  return { degree, accidental, octave };
}

export function createNote(
  pitch: number,
  duration: number,
  extra: Partial<Pick<Note, 'lyric' | 'tie' | 'grace' | 'spelling' | 'extensions'>> = {},
): Note {
  const note: Note = { pitch: normalizePitch(pitch), duration: normalizeDuration(duration) };
  if (extra.lyric !== undefined && extra.lyric !== '') note.lyric = extra.lyric;
  if (extra.tie) note.tie = true;
  if (extra.grace) note.grace = normalizeGraceNote(extra.grace);
  if (extra.spelling) note.spelling = normalizeSpelling(extra.spelling);
  if (extra.extensions !== undefined) {
    const extensions = validateExtensionMap(extra.extensions, 'note.extensions');
    if (extensions) note.extensions = extensions;
  }
  return note;
}

export function createRest(duration: number): Note {
  return { pitch: REST, duration: normalizeDuration(duration) };
}

export function createTrack(name = 'Melody', notes: Note[] = []): Track {
  return { name, notes: notes.map(cloneNote) };
}

export function createEmptyScore(partial: Partial<Score> = {}): Score {
  const score: Score = {
    key: normalizeKey(partial.key ?? 0),
    timeSignature: normalizeTimeSignature(partial.timeSignature ?? [4, 4]),
    tempo: normalizeTempo(partial.tempo ?? DEFAULT_TEMPO),
    tracks: partial.tracks && partial.tracks.length > 0 ? partial.tracks.map(cloneTrack) : [createTrack('Melody')],
  };
  if (partial.title) score.title = partial.title;
  if (partial.composer) score.composer = partial.composer;
  if (partial.extensions !== undefined) {
    const extensions = validateExtensionMap(partial.extensions, 'score.extensions');
    if (extensions) score.extensions = extensions;
  }
  return score;
}

export function cloneNote(note: Note): Note {
  const copy: Note = { pitch: note.pitch, duration: note.duration };
  if (note.lyric !== undefined) copy.lyric = note.lyric;
  if (note.tie) copy.tie = true;
  if (note.grace) copy.grace = { ...note.grace };
  if (note.spelling) copy.spelling = { ...note.spelling };
  if (note.extensions !== undefined) copy.extensions = cloneExtensionMap(note.extensions);
  return copy;
}

export function cloneTrack(track: Track): Track {
  const copy: Track = { name: track.name, notes: track.notes.map(cloneNote) };
  if (track.extensions !== undefined) copy.extensions = cloneExtensionMap(track.extensions);
  return copy;
}

export function cloneScore(score: Score): Score {
  const copy: Score = {
    key: score.key,
    timeSignature: [score.timeSignature[0], score.timeSignature[1]],
    tempo: score.tempo,
    tracks: score.tracks.map(cloneTrack),
  };
  if (score.title !== undefined) copy.title = score.title;
  if (score.composer !== undefined) copy.composer = score.composer;
  if (score.extensions !== undefined) copy.extensions = cloneExtensionMap(score.extensions);
  return copy;
}

export function normalizeKey(key: number): number {
  if (!Number.isFinite(key)) return 0;
  return ((Math.round(key) % 12) + 12) % 12;
}

export function normalizeTimeSignature(ts: [number, number]): [number, number] {
  const [num, den] = ts;
  const validNum = Number.isFinite(num) && num > 0 ? Math.min(32, Math.round(num)) : 4;
  const validDen = [1, 2, 4, 8, 16].includes(den) ? Math.round(den) : 4;
  return [validNum, validDen];
}

export function normalizeTempo(tempo: number): number {
  if (!Number.isFinite(tempo)) return DEFAULT_TEMPO;
  return Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(tempo)));
}

export function normalizePitch(pitch: number): number {
  if (pitch === REST) return REST;
  if (!Number.isFinite(pitch)) return REST;
  return Math.min(127, Math.max(0, Math.round(pitch)));
}

export function normalizeDuration(duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 1;
  // Snap to 1/64 quarter resolution to remove floating point noise.
  const snapped = Math.round(duration * 64) / 64;
  return snapped > 0 ? snapped : 1;
}

export function isRest(note: Note): boolean {
  return note.pitch === REST;
}

export function isDefaultTrack(score: Score): boolean {
  return score.tracks.length === 1 && score.tracks[0].name === 'Melody' && score.tracks[0].notes.length === 0;
}
