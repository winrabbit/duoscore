import { createEmptyScore, createNote, createRest, type Score } from './model';
import { pitchFromDegree } from './pitch';

export interface DemoGraceInput {
  /** Jianpu degree 1-7 of the grace note. */
  degree: number;
  /** Relative octave, 0 = no dots. */
  octave?: number;
}

export interface DemoNoteInput {
  /** Jianpu degree 1-7, 0 for rest. */
  degree: number;
  /** Relative octave, 0 = no dots. */
  octave?: number;
  /** Duration in quarter units. */
  duration: number;
  lyric?: string;
  tie?: boolean;
  /** Optional grace note (倚音) before this note. */
  grace?: DemoGraceInput;
}

/** Build a demo melody from jianpu degrees in the given key. */
export function buildDemoScore(
  key: number,
  sequence: DemoNoteInput[],
  options: { title?: string; composer?: string; tempo?: number; timeSignature?: [number, number] } = {},
): Score {
  const notes = sequence.map((item) => {
    if (item.degree === 0) {
      return createRest(item.duration);
    }
    const grace = item.grace ? { pitch: pitchFromDegree(item.grace.degree, item.grace.octave ?? 0, key) } : undefined;
    return createNote(pitchFromDegree(item.degree, item.octave ?? 0, key), item.duration, {
      lyric: item.lyric,
      tie: item.tie,
      grace,
    });
  });
  return createEmptyScore({
    key,
    tempo: options.tempo ?? 100,
    timeSignature: options.timeSignature ?? [4, 4],
    title: options.title,
    composer: options.composer,
    tracks: [{ name: 'Melody', notes }],
  });
}

/** Default sample: Ode to Joy opening phrase (public domain), C major. */
export function createDemoScore(): Score {
  return buildDemoScore(
    0,
    [
      { degree: 3, duration: 1, lyric: 'Ode' },
      { degree: 3, duration: 1, lyric: 'to' },
      { degree: 4, duration: 1, lyric: 'joy' },
      { degree: 5, duration: 1, lyric: 'sing' },
      { degree: 5, duration: 1, lyric: 'joy' },
      { degree: 4, duration: 1, lyric: 'to' },
      { degree: 3, duration: 1, lyric: 'joy' },
      { degree: 2, duration: 1, lyric: 'sing' },
      { degree: 1, duration: 1, lyric: 'Ode' },
      { degree: 1, duration: 1, lyric: 'to' },
      { degree: 2, duration: 1, lyric: 'joy' },
      { degree: 3, duration: 1, lyric: 'sing' },
      { degree: 3, duration: 1.5 },
      { degree: 2, duration: 0.5, tie: true },
      { degree: 2, duration: 2 },
      { degree: 3, duration: 1, lyric: 'Ode' },
      { degree: 3, duration: 1, lyric: 'to' },
      { degree: 4, duration: 1, lyric: 'joy' },
      { degree: 5, duration: 1, lyric: 'sing' },
      { degree: 5, duration: 1, lyric: 'joy' },
      { degree: 4, duration: 1, lyric: 'to' },
      { degree: 3, duration: 1, lyric: 'joy' },
      { degree: 2, duration: 1, lyric: 'sing' },
      { degree: 1, duration: 1, lyric: 'Ode' },
      { degree: 1, duration: 1, lyric: 'to' },
      { degree: 2, duration: 1, lyric: 'joy' },
      { degree: 3, duration: 1, lyric: 'sing' },
      { degree: 2, duration: 1.5 },
      { degree: 1, duration: 0.5, tie: true },
      { degree: 1, duration: 2 },
    ],
    { title: 'Ode to Joy', composer: 'Ludwig van Beethoven', tempo: 96 },
  );
}

/** Jingle Bells chorus (public domain, 1857), C major, 16 measures. */
export function createJingleBellsScore(): Score {
  return buildDemoScore(
    0,
    [
      // Jingle bells, jingle bells
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 2 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 2 },
      // jingle all the way
      { degree: 3, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 1, octave: 1, duration: 1 },
      { degree: 2, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 4 },
      // Oh what fun it is to ride
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 1 },
      // in a one-horse open sleigh, hey
      { degree: 3, octave: 1, duration: 1 },
      { degree: 2, octave: 1, duration: 1 },
      { degree: 2, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 1 },
      { degree: 2, octave: 1, duration: 2 },
      { degree: 5, duration: 2 },
      // Repeat chorus
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 2 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 2 },
      { degree: 3, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 1, octave: 1, duration: 1 },
      { degree: 2, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 4 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 1 },
      { degree: 3, octave: 1, duration: 1 },
      { degree: 5, octave: 1, duration: 1 },
      { degree: 5, octave: 1, duration: 1 },
      { degree: 4, octave: 1, duration: 1 },
      { degree: 2, octave: 1, duration: 1 },
      { degree: 1, octave: 1, duration: 4 },
    ],
    { title: 'Jingle Bells', composer: 'James Lord Pierpont', tempo: 120 },
  );
}

/** Twinkle, Twinkle, Little Star (public domain traditional), C major, 12 measures. */
export function createTwinkleTwinkleScore(): Score {
  return buildDemoScore(
    0,
    [
      { degree: 1, duration: 1 },
      { degree: 1, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 6, duration: 1 },
      { degree: 6, duration: 1 },
      { degree: 5, duration: 2 },
      { degree: 4, duration: 1 },
      { degree: 4, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 2, duration: 1 },
      { degree: 2, duration: 1 },
      { degree: 1, duration: 2 },
      { degree: 5, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 4, duration: 1 },
      { degree: 4, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 2, duration: 2 },
      { degree: 5, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 4, duration: 1 },
      { degree: 4, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 2, duration: 2 },
      { degree: 1, duration: 1 },
      { degree: 1, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 5, duration: 1 },
      { degree: 6, duration: 1 },
      { degree: 6, duration: 1 },
      { degree: 5, duration: 2 },
      { degree: 4, duration: 1 },
      { degree: 4, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 2, duration: 1 },
      { degree: 2, duration: 1 },
      { degree: 1, duration: 2 },
    ],
    { title: 'Twinkle, Twinkle, Little Star', composer: 'Traditional', tempo: 100 },
  );
}

export const DEMO_SONG_IDS = ['ode-to-joy', 'jingle-bells', 'twinkle'] as const;
export type DemoSongId = (typeof DEMO_SONG_IDS)[number];

export interface DemoScoreDefinition {
  id: DemoSongId;
  title: string;
  create: () => Score;
}

export const DEMO_SCORES: DemoScoreDefinition[] = [
  { id: 'ode-to-joy', title: 'Ode to Joy', create: createDemoScore },
  { id: 'jingle-bells', title: 'Jingle Bells', create: createJingleBellsScore },
  { id: 'twinkle', title: 'Twinkle, Twinkle, Little Star', create: createTwinkleTwinkleScore },
];

export function getDemoScore(id: string): DemoScoreDefinition | undefined {
  return DEMO_SCORES.find((song) => song.id === id);
}

export function createDemoScoreById(id: string): Score {
  const song = getDemoScore(id) ?? DEMO_SCORES[0];
  return song.create();
}
