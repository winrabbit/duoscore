import { ExtensionFormatError, validateExtensionMap, type ExtensionMap } from './extensions';
import {
  MAX_TEMPO,
  MIN_TEMPO,
  REST,
  cloneScore,
  normalizeKey,
  normalizePitch,
  normalizeTempo,
  normalizeTimeSignature,
  type Note,
  type Score,
  type Track,
} from './model';

export class ScoreFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ScoreFormatError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseExtensions(value: unknown, path: string): ExtensionMap | undefined {
  try {
    return validateExtensionMap(value, `${path}.extensions`);
  } catch (error) {
    if (error instanceof ExtensionFormatError) throw new ScoreFormatError(error.message);
    throw error;
  }
}

function parseNote(value: unknown, path: string): Note {
  if (!isRecord(value)) throw new ScoreFormatError(`${path} must be an object`);
  const pitch = value.pitch;
  if (typeof pitch !== 'number' || !Number.isFinite(pitch)) {
    throw new ScoreFormatError(`${path}.pitch must be a number (MIDI pitch or REST = ${REST})`);
  }
  const normalizedPitch = pitch === REST ? REST : normalizePitch(pitch);
  if (pitch !== REST && (pitch < 0 || pitch > 127)) {
    throw new ScoreFormatError(`${path}.pitch must be between 0 and 127, or REST (-1)`);
  }
  const duration = value.duration;
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) {
    throw new ScoreFormatError(`${path}.duration must be a positive number`);
  }
  const note: Note = { pitch: normalizedPitch, duration };
  if (typeof value.lyric === 'string' && value.lyric.length > 0) note.lyric = value.lyric;
  if (value.tie === true) note.tie = true;
  if (value.spelling !== undefined) {
    if (!isRecord(value.spelling)) throw new ScoreFormatError(`${path}.spelling must be an object`);
    const degree = value.spelling.degree;
    const accidental = value.spelling.accidental ?? '';
    const octave = value.spelling.octave ?? 0;
    if (typeof degree !== 'number' || !Number.isInteger(degree) || degree < 1 || degree > 7) {
      throw new ScoreFormatError(`${path}.spelling.degree must be an integer between 1 and 7`);
    }
    if (typeof accidental !== 'string' || !['', '#', 'b', '##', 'bb', 'n'].includes(accidental)) {
      throw new ScoreFormatError(`${path}.spelling.accidental must be one of "", "#", "b", "##", "bb", "n"`);
    }
    if (typeof octave !== 'number' || !Number.isInteger(octave) || octave < -4 || octave > 4) {
      throw new ScoreFormatError(`${path}.spelling.octave must be an integer between -4 and 4`);
    }
    note.spelling = { degree, accidental: accidental as NonNullable<Note['spelling']>['accidental'], octave };
  }
  if (value.grace !== undefined) {
    if (!isRecord(value.grace)) throw new ScoreFormatError(`${path}.grace must be an object`);
    const gracePitch = value.grace.pitch;
    if (typeof gracePitch !== 'number' || !Number.isFinite(gracePitch) || gracePitch < 0 || gracePitch > 127) {
      throw new ScoreFormatError(`${path}.grace.pitch must be between 0 and 127`);
    }
    const grace: NonNullable<Note['grace']> = { pitch: normalizePitch(gracePitch) };
    const graceDuration = value.grace.duration;
    if (graceDuration !== undefined) {
      if (typeof graceDuration !== 'number' || !Number.isFinite(graceDuration) || graceDuration <= 0) {
        throw new ScoreFormatError(`${path}.grace.duration must be a positive number`);
      }
      grace.duration = graceDuration;
    }
    note.grace = grace;
  }
  if (value.extensions !== undefined) {
    const extensions = parseExtensions(value.extensions, path);
    if (extensions !== undefined) note.extensions = extensions;
  }
  return note;
}

function parseTrack(value: unknown, path: string): Track {
  if (!isRecord(value)) throw new ScoreFormatError(`${path} must be an object`);
  const name = typeof value.name === 'string' && value.name.trim() ? value.name : 'Melody';
  const notesRaw = value.notes ?? [];
  if (!Array.isArray(notesRaw)) throw new ScoreFormatError(`${path}.notes must be an array`);
  const track: Track = {
    name,
    notes: notesRaw.map((n, i) => parseNote(n, `${path}.notes[${i}]`)),
  };
  if (value.extensions !== undefined) {
    const extensions = parseExtensions(value.extensions, path);
    if (extensions !== undefined) track.extensions = extensions;
  }
  return track;
}

/** Validate and normalize an unknown value into a Score. */
export function validateScore(value: unknown): Score {
  if (!isRecord(value)) throw new ScoreFormatError('Score must be a JSON object');
  const key = typeof value.key === 'number' ? normalizeKey(value.key) : 0;
  let timeSignature: [number, number] = [4, 4];
  if (Array.isArray(value.timeSignature) && value.timeSignature.length === 2) {
    const [num, den] = value.timeSignature;
    if (
      typeof num !== 'number' ||
      typeof den !== 'number' ||
      !Number.isFinite(num) ||
      !Number.isFinite(den) ||
      num <= 0 ||
      num > 32 ||
      ![1, 2, 4, 8, 16].includes(den)
    ) {
      throw new ScoreFormatError('timeSignature must be [beats, beatUnit], e.g. [4, 4]');
    }
    timeSignature = normalizeTimeSignature([num, den]);
  }
  const tempoRaw = typeof value.tempo === 'number' ? value.tempo : 100;
  if (!Number.isFinite(tempoRaw) || tempoRaw < MIN_TEMPO || tempoRaw > MAX_TEMPO) {
    throw new ScoreFormatError(`tempo must be between ${MIN_TEMPO} and ${MAX_TEMPO}`);
  }
  const tempo = normalizeTempo(tempoRaw);
  let tracksRaw = value.tracks;
  if (tracksRaw === undefined) {
    tracksRaw = [{ name: 'Melody', notes: [] }];
  }
  if (!Array.isArray(tracksRaw) || tracksRaw.length === 0) {
    throw new ScoreFormatError('tracks must be a non-empty array');
  }
  const tracks = tracksRaw.map((t, i) => parseTrack(t, `tracks[${i}]`));
  const score: Score = { key, timeSignature, tempo, tracks };
  if (typeof value.title === 'string' && value.title.trim()) score.title = value.title.trim();
  if (typeof value.composer === 'string' && value.composer.trim()) score.composer = value.composer.trim();
  if (value.extensions !== undefined) {
    const extensions = parseExtensions(value.extensions, 'score');
    if (extensions !== undefined) score.extensions = extensions;
  }
  return score;
}

export function scoreFromJSON(input: string | unknown): Score {
  let data: unknown = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch (error) {
      throw new ScoreFormatError(`Invalid JSON: ${(error as Error).message}`);
    }
  }
  return validateScore(data);
}

export function scoreToJSON(score: Score, pretty = true): string {
  return JSON.stringify(score, null, pretty ? 2 : 0);
}

/** Export to a plain serializable object (deep clone, drops undefined fields). */
export function scoreToObject(score: Score): Score {
  return cloneScore(score);
}

export function isScore(value: unknown): value is Score {
  try {
    validateScore(value);
    return true;
  } catch {
    return false;
  }
}
