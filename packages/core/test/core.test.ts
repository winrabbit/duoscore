import { describe, expect, it } from 'vitest';
import {
  DEMO_SCORES,
  ExtensionFormatError,
  History,
  InsertNoteCommand,
  REST,
  RemoveIndicesCommand,
  RemoveNoteCommand,
  SetComposerCommand,
  SetGraceCommand,
  createDemoScoreById,
  createJingleBellsScore,
  createTwinkleTwinkleScore,
  getDemoScore,
  SetKeyTransposeCommand,
  SetTimeSignatureCommand,
  SetTitleCommand,
  UpdateMetaCommand,
  UpdateNoteCommand,
  beatOfNote,
  clampSelection,
  cloneScore,
  createDemoScore,
  createEmptyScore,
  createNote,
  degreeFromPitch,
  deleteExtension,
  getExtensionData,
  getExtensionRecord,
  isValidExtensionNamespace,
  setExtension,
  getDurationDisplay,
  getExtensionDashes,
  makeIndicesSelection,
  measureCapacity,
  noteIndexAtBeat,
  pitchFromDegree,
  scoreFromJSON,
  scoreToJSON,
  selectionContains,
  selectionIndices,
  selectionLength,
  splitMeasures,
  toggleDot,
  totalBeats,
  transposeScore,
  validateScore,
  ScoreFormatError,
  normalizeKey,
  nextLongerDuration,
  nextShorterDuration,
} from '../src';

describe('model & pitch mapping', () => {
  it('maps jianpu degrees to MIDI pitches for C major', () => {
    expect(pitchFromDegree(1, 0, 0)).toBe(60);
    expect(pitchFromDegree(2, 0, 0)).toBe(62);
    expect(pitchFromDegree(3, 0, 0)).toBe(64);
    expect(pitchFromDegree(4, 0, 0)).toBe(65);
    expect(pitchFromDegree(5, 0, 0)).toBe(67);
    expect(pitchFromDegree(6, 0, 0)).toBe(69);
    expect(pitchFromDegree(7, 0, 0)).toBe(71);
    expect(pitchFromDegree(1, 1, 0)).toBe(72);
    expect(pitchFromDegree(1, -1, 0)).toBe(48);
  });

  it('maps jianpu degrees to MIDI for other keys (1=G, 1=F, 1=Bb)', () => {
    expect(pitchFromDegree(1, 0, 7)).toBe(67); // G4
    expect(pitchFromDegree(7, 0, 7)).toBe(78); // F#5
    expect(pitchFromDegree(1, 0, 5)).toBe(65); // F4
    expect(pitchFromDegree(4, 0, 5)).toBe(70); // Bb4
    expect(pitchFromDegree(1, 0, 10)).toBe(70); // Bb4
  });

  it('round-trips degreeFromPitch for diatonic notes', () => {
    for (const key of [0, 2, 5, 7, 9, 10, 11]) {
      for (let degree = 1; degree <= 7; degree++) {
        for (const octave of [-1, 0, 1]) {
          const pitch = pitchFromDegree(degree, octave, key);
          const info = degreeFromPitch(pitch, key);
          expect(info).toEqual({ degree, accidental: '', octave });
        }
      }
    }
  });

  it('normalizes keys into 0..11', () => {
    expect(normalizeKey(-1)).toBe(11);
    expect(normalizeKey(12)).toBe(0);
    expect(normalizeKey(25)).toBe(1);
  });
});

describe('extension data', () => {
  it('preserves namespaced extension records on score, track and note through JSON and cloning', () => {
    const score = createEmptyScore({
      title: 'Extended',
      extensions: {
        studio: { version: 1, data: { dynamics: [{ beat: 0, mark: 'f' }] }, meta: { source: 'test' } },
      },
      tracks: [
        {
          name: 'Melody',
          extensions: { 'com.example.arranger': { version: '1.0', data: { layout: 'wide' } } },
          notes: [
            createNote(60, 1, {
              extensions: { studio: { version: 1, data: { articulation: 'staccato' } } },
            }),
          ],
        },
      ],
    });
    const parsed = scoreFromJSON(scoreToJSON(score));
    expect(parsed.extensions).toEqual({
      studio: { version: 1, data: { dynamics: [{ beat: 0, mark: 'f' }] }, meta: { source: 'test' } },
    });
    expect(parsed.tracks[0].extensions).toEqual({
      'com.example.arranger': { version: '1.0', data: { layout: 'wide' } },
    });
    expect(parsed.tracks[0].notes[0].extensions).toEqual({
      studio: { version: 1, data: { articulation: 'staccato' } },
    });

    // Clones are deep and independent.
    const cloned = cloneScore(parsed);
    const sourceData = cloned.extensions!.studio.data as { dynamics: Array<{ mark: string }> };
    sourceData.dynamics[0].mark = 'p';
    expect((parsed.extensions!.studio.data as { dynamics: Array<{ mark: string }> }).dynamics[0].mark).toBe('f');

    // Transposition keeps extension payloads untouched.
    const transposed = transposeScore(parsed, { semitones: 2 });
    expect(transposed.extensions).toEqual(parsed.extensions);
    expect(transposed.tracks[0].notes[0].extensions).toEqual(parsed.tracks[0].notes[0].extensions);
  });

  it('provides namespaced read/write helpers and validates the envelope', () => {
    const score = createEmptyScore();
    const record = setExtension(score, 'com.example.studio', 2, { marks: ['accent'] }, { author: 'test' });
    expect(record).toEqual({ version: 2, data: { marks: ['accent'] }, meta: { author: 'test' } });
    expect(getExtensionData(score, 'com.example.studio')).toEqual({ marks: ['accent'] });
    expect(getExtensionRecord(score, 'com.example.studio')?.version).toBe(2);
    expect(deleteExtension(score, 'com.example.studio')).toBe(true);
    expect(score.extensions).toBeUndefined();
    expect(deleteExtension(score, 'com.example.studio')).toBe(false);

    expect(isValidExtensionNamespace('studio')).toBe(true);
    expect(isValidExtensionNamespace('com.example.studio')).toBe(true);
    expect(isValidExtensionNamespace('Bad Namespace')).toBe(false);
    expect(isValidExtensionNamespace('../escape')).toBe(false);
    expect(() => setExtension(score, 'Bad Namespace', 1, {})).toThrow(ExtensionFormatError);

    const base = createEmptyScore();
    expect(() => validateScore({ ...base, extensions: { Studio: { version: 1, data: {} } } })).toThrow(
      ScoreFormatError,
    );
    expect(() => validateScore({ ...base, extensions: { studio: { version: 1 } } })).toThrow(ScoreFormatError);
    expect(() => validateScore({ ...base, extensions: { studio: { version: 1, data: {}, extra: true } } })).toThrow(
      ScoreFormatError,
    );
    expect(() => validateScore({ ...base, extensions: { studio: { version: 1, data: { fn: () => 1 } } } })).toThrow(
      ScoreFormatError,
    );
    expect(() => validateScore({ ...base, extensions: { studio: { version: 1, data: { bad: Number.NaN } } } })).toThrow(
      ScoreFormatError,
    );
    expect(() => validateScore({ ...base, extensions: [] })).toThrow(ScoreFormatError);
  });
});

describe('note spelling', () => {
  it('preserves explicit degree/accidental spelling and updates octave transposition', () => {
    const score = createEmptyScore({
      tracks: [
        {
          name: 'M',
          notes: [createNote(63, 1, { spelling: { degree: 3, accidental: 'b', octave: 0 } })],
        },
      ],
    });
    const parsed = scoreFromJSON(scoreToJSON(score));
    expect(parsed.tracks[0].notes[0].spelling).toEqual({ degree: 3, accidental: 'b', octave: 0 });
    expect(cloneScore(parsed).tracks[0].notes[0].spelling).toEqual({ degree: 3, accidental: 'b', octave: 0 });

    const semitone = transposeScore(parsed, { semitones: 2 });
    expect(semitone.key).toBe(2);
    expect(semitone.tracks[0].notes[0].spelling).toEqual({ degree: 3, accidental: 'b', octave: 0 });
    const octave = transposeScore(parsed, { octaves: 1 });
    expect(octave.tracks[0].notes[0].spelling).toEqual({ degree: 3, accidental: 'b', octave: 1 });

    expect(() =>
      validateScore({
        ...createEmptyScore(),
        tracks: [
          {
            name: 'M',
            notes: [{ pitch: 60, duration: 1, spelling: { degree: 9, accidental: '#', octave: 0 } }],
          },
        ],
      }),
    ).toThrow(ScoreFormatError);
    expect(() =>
      validateScore({
        ...createEmptyScore(),
        tracks: [
          { name: 'M', notes: [{ pitch: 60, duration: 1, spelling: { degree: 1, accidental: 'x', octave: 0 } }] },
        ],
      }),
    ).toThrow(ScoreFormatError);
  });
});

describe('durations & measures', () => {
  it('derives measure capacity from time signature', () => {
    expect(measureCapacity([4, 4])).toBe(4);
    expect(measureCapacity([3, 4])).toBe(3);
    expect(measureCapacity([6, 8])).toBe(3);
    expect(measureCapacity([2, 2])).toBe(4);
    expect(measureCapacity([3, 8])).toBe(1.5);
  });

  it('splits a flat note list into measures by time', () => {
    const score = createDemoScore();
    const notes = score.tracks[0].notes;
    expect(totalBeats(notes)).toBe(32);
    expect(notes).toHaveLength(30);
    const measures = splitMeasures(notes, 4);
    expect(measures).toHaveLength(8);
    expect(measures.every((m) => m.notes.length > 0)).toBe(true);
    expect(measures[0].notes.map((n) => n.index)).toEqual([0, 1, 2, 3]);
    expect(measures[7].notes.map((n) => n.index)).toEqual([27, 28, 29]);
  });

  it('provides multiple demo songs including Jingle Bells', () => {
    expect(DEMO_SCORES.map((song) => song.id)).toEqual(['ode-to-joy', 'jingle-bells', 'twinkle']);
    expect(getDemoScore('jingle-bells')?.title).toBe('Jingle Bells');

    const jingle = createJingleBellsScore();
    expect(jingle.title).toBe('Jingle Bells');
    expect(jingle.composer).toBe('James Lord Pierpont');
    expect(jingle.key).toBe(0);
    expect(jingle.tracks[0].notes).toHaveLength(49);
    expect(totalBeats(jingle.tracks[0].notes)).toBe(64);
    expect(splitMeasures(jingle.tracks[0].notes, 4)).toHaveLength(16);

    const twinkle = createTwinkleTwinkleScore();
    expect(twinkle.title).toBe('Twinkle, Twinkle, Little Star');
    expect(twinkle.tracks[0].notes).toHaveLength(42);
    expect(totalBeats(twinkle.tracks[0].notes)).toBe(48);
    expect(createDemoScoreById('jingle-bells').title).toBe('Jingle Bells');
    expect(createDemoScoreById('unknown').title).toBe('Ode to Joy');
  });

  it('starts a new measure exactly on a barline', () => {
    const notes = [createNote(60, 4), createNote(62, 1), createNote(64, 1)];
    const measures = splitMeasures(notes, 4);
    expect(measures).toHaveLength(2);
    expect(measures[0].notes.map((n) => n.index)).toEqual([0]);
    expect(measures[1].notes.map((n) => n.index)).toEqual([1, 2]);
  });

  it('computes duration display with dots and underlines', () => {
    expect(getDurationDisplay(1)).toMatchObject({ base: 1, dotted: false, underlines: 0, short: false });
    expect(getDurationDisplay(1.5)).toMatchObject({ base: 1, dotted: true, underlines: 0 });
    expect(getDurationDisplay(0.5)).toMatchObject({ base: 0.5, dotted: false, underlines: 1 });
    expect(getDurationDisplay(0.75)).toMatchObject({ base: 0.5, dotted: true, underlines: 1 });
    expect(getDurationDisplay(0.25)).toMatchObject({ base: 0.25, dotted: false, underlines: 2 });
    expect(getDurationDisplay(0.125)).toMatchObject({ base: 0.125, dotted: false, underlines: 3 });
  });

  it('derives extension dashes (增时线) for half notes and longer', () => {
    expect(getExtensionDashes(1)).toBe(0);
    expect(getExtensionDashes(1.5)).toBe(0);
    expect(getExtensionDashes(0.5)).toBe(0);
    expect(getExtensionDashes(2)).toBe(1);
    expect(getExtensionDashes(3)).toBe(2);
    expect(getExtensionDashes(4)).toBe(3);
    expect(getExtensionDashes(6)).toBe(5);
  });

  it('toggles dots and steps duration', () => {
    expect(toggleDot(1)).toBe(1.5);
    expect(toggleDot(1.5)).toBe(1);
    expect(toggleDot(0.5)).toBe(0.75);
    expect(nextLongerDuration(1)).toBe(2);
    expect(nextLongerDuration(1.5)).toBe(1.5);
    expect(nextShorterDuration(0.5)).toBe(0.25);
    expect(nextShorterDuration(0.25)).toBe(0.125);
  });

  it('finds note index at a beat', () => {
    const notes = [createNote(60, 1), createNote(62, 2), createNote(64, 0.5)];
    expect(noteIndexAtBeat(notes, 0)).toBe(0);
    expect(noteIndexAtBeat(notes, 0.99)).toBe(0);
    expect(noteIndexAtBeat(notes, 1)).toBe(1);
    expect(noteIndexAtBeat(notes, 3.2)).toBe(2);
    expect(noteIndexAtBeat(notes, 4)).toBeNull();
    expect(beatOfNote(notes, 2)).toBe(3);
  });
});

describe('serialization', () => {
  it('round-trips JSON', () => {
    const score = createDemoScore();
    const parsed = scoreFromJSON(scoreToJSON(score));
    expect(parsed).toEqual(score);
  });

  it('validates and rejects invalid scores', () => {
    expect(() => scoreFromJSON('{bad json')).toThrow(ScoreFormatError);
    expect(() => validateScore({ timeSignature: [4, 0] })).toThrow(ScoreFormatError);
    expect(() => validateScore({ tempo: 1000 })).toThrow(ScoreFormatError);
    expect(() => validateScore({ tracks: [] })).toThrow(ScoreFormatError);
    expect(() => validateScore({ tracks: [{ notes: [{ pitch: 200, duration: 1 }] }] })).toThrow(ScoreFormatError);
    expect(() => validateScore({ tracks: [{ notes: [{ pitch: 60, duration: -1 }] }] })).toThrow(ScoreFormatError);
  });

  it('accepts rests and strips empty lyrics', () => {
    const score = validateScore({
      key: 0,
      timeSignature: [4, 4],
      tempo: 100,
      tracks: [{ name: 'T', notes: [{ pitch: REST, duration: 1, lyric: '' }] }],
    });
    expect(score.tracks[0].notes[0]).toEqual({ pitch: REST, duration: 1 });
  });

  it('validates, clones and transposes grace notes', () => {
    const score = createEmptyScore({
      key: 7,
      tracks: [{ name: 'M', notes: [createNote(64, 1, { grace: { pitch: 67, duration: 0.25 } })] }],
    });
    const parsed = scoreFromJSON(scoreToJSON(score));
    expect(parsed.tracks[0].notes[0].grace).toEqual({ pitch: 67, duration: 0.25 });
    const up = transposeScore(score, { semitones: 2 });
    expect(up.key).toBe(9);
    expect(up.tracks[0].notes[0].pitch).toBe(66);
    expect(up.tracks[0].notes[0].grace?.pitch).toBe(69);
    expect(() => validateScore({ tracks: [{ notes: [{ pitch: 60, duration: 1, grace: { pitch: 200 } }] }] })).toThrow(
      ScoreFormatError,
    );
    expect(() =>
      validateScore({ tracks: [{ notes: [{ pitch: 60, duration: 1, grace: { pitch: 60, duration: 0 } }] }] }),
    ).toThrow(ScoreFormatError);
  });
});

describe('commands & history', () => {
  it('inserts and undoes notes', () => {
    const score = createEmptyScore();
    const history = new History();
    history.execute(score, new InsertNoteCommand(0, 0, createNote(60, 1)));
    history.execute(score, new InsertNoteCommand(0, 1, createNote(62, 1)));
    expect(score.tracks[0].notes).toHaveLength(2);
    history.undo(score);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([60]);
    history.redo(score);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([60, 62]);
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
  });

  it('supports non-contiguous selection helpers and multi-note deletion', () => {
    const selection = makeIndicesSelection(0, [3, 1, 3], 5);
    expect(selection).toEqual({ trackIndex: 0, start: 1, end: 4, indices: [1, 3] });
    expect(selectionIndices(selection!)).toEqual([1, 3]);
    expect(selectionLength(selection!)).toBe(2);
    expect(selectionContains(selection!, 1)).toBe(true);
    expect(selectionContains(selection!, 2)).toBe(false);
    // Clamping can collapse a non-contiguous selection into a contiguous range
    expect(clampSelection({ trackIndex: 0, start: 1, end: 4, indices: [1, 3] }, 3)).toEqual({
      trackIndex: 0,
      start: 1,
      end: 2,
    });

    const score = createEmptyScore({
      tracks: [{ name: 'M', notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1), createNote(65, 1)] }],
    });
    const history = new History();
    history.execute(score, new RemoveIndicesCommand(0, [3, 1]));
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([60, 64]);
    history.undo(score);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([60, 62, 64, 65]);
    history.redo(score);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([60, 64]);
  });

  it('adds and removes grace notes with undo and redo', () => {
    const score = createEmptyScore({
      key: 7,
      tracks: [{ name: 'M', notes: [createNote(64, 1)] }],
    });
    const history = new History();
    history.execute(score, new SetGraceCommand(0, 0, { pitch: 67 }));
    expect(score.tracks[0].notes[0].grace).toEqual({ pitch: 67 });
    history.undo(score);
    expect(score.tracks[0].notes[0].grace).toBeUndefined();
    history.redo(score);
    expect(score.tracks[0].notes[0].grace).toEqual({ pitch: 67 });
    history.execute(score, new SetGraceCommand(0, 0, null));
    expect(score.tracks[0].notes[0].grace).toBeUndefined();
    history.undo(score);
    expect(score.tracks[0].notes[0].grace).toEqual({ pitch: 67 });
  });

  it('removes and restores notes', () => {
    const score = createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1), createNote(64, 1)] }] });
    const history = new History();
    history.execute(score, new RemoveNoteCommand(0, 0));
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([64]);
    history.undo(score);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([60, 64]);
  });

  it('coalesces rapid updates with the same coalesce key', () => {
    const score = createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] });
    const history = new History();
    const before = score.tracks[0].notes[0];
    history.execute(score, new UpdateNoteCommand(0, 0, before, { ...before, lyric: 'a' }, 'Lyric', 'lyric:0:0'));
    expect(score.tracks[0].notes[0].lyric).toBe('a');
    history.execute(score, new UpdateNoteCommand(0, 0, before, { ...before, lyric: 'ab' }, 'Lyric', 'lyric:0:0'));
    expect(history.length).toBe(1);
    expect(score.tracks[0].notes[0].lyric).toBe('ab');
    history.undo(score);
    expect(score.tracks[0].notes[0].lyric).toBeUndefined();
  });

  it('edits title and composer with undo and coalescing', () => {
    const score = createEmptyScore();
    const history = new History();
    history.execute(score, new SetTitleCommand('Hello'));
    expect(score.title).toBe('Hello');
    history.execute(score, new SetComposerCommand('Alice'));
    expect(score.composer).toBe('Alice');
    history.execute(score, new UpdateMetaCommand('title', 'Hello World', 'Edit title', 'meta:title'));
    history.execute(score, new UpdateMetaCommand('title', 'Hello World!', 'Edit title', 'meta:title'));
    expect(history.length).toBe(3); // title coalesced into one command
    expect(score.title).toBe('Hello World!');
    history.undo(score);
    expect(score.title).toBe('Hello');
    history.undo(score);
    expect(score.composer).toBeUndefined();
    history.redo(score);
    expect(score.composer).toBe('Alice');
    history.execute(score, new SetTitleCommand('   '));
    expect(score.title).toBeUndefined();
    history.undo(score);
    expect(score.title).toBe('Hello');
  });

  it('transposes by semitones and octaves', () => {
    const score = createEmptyScore({
      key: 0,
      tracks: [{ name: 'M', notes: [createNote(60, 1), createNote(REST, 1)] }],
    });
    const up = transposeScore(score, { semitones: 2 });
    expect(up.key).toBe(2);
    expect(up.tracks[0].notes[0].pitch).toBe(62);
    expect(up.tracks[0].notes[1].pitch).toBe(REST);
    const octave = transposeScore(score, { octaves: 1 });
    expect(octave.key).toBe(0);
    expect(octave.tracks[0].notes[0].pitch).toBe(72);
    expect(score.tracks[0].notes[0].pitch).toBe(60);
  });

  it('changing key keeps jianpu digits unchanged by shifting pitches', () => {
    const score = createEmptyScore({
      key: 0,
      tracks: [{ name: 'M', notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1)] }],
    });
    const history = new History();
    history.execute(score, new SetKeyTransposeCommand(7)); // C -> G
    expect(score.key).toBe(7);
    expect(score.tracks[0].notes.map((n) => degreeFromPitch(n.pitch, score.key)?.degree)).toEqual([1, 2, 3]);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([67, 69, 71]);
    history.undo(score);
    expect(score.key).toBe(0);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([60, 62, 64]);
  });

  it('changes time signature and undoes', () => {
    const score = createEmptyScore();
    const history = new History();
    history.execute(score, new SetTimeSignatureCommand([3, 4]));
    expect(score.timeSignature).toEqual([3, 4]);
    history.undo(score);
    expect(score.timeSignature).toEqual([4, 4]);
  });

  it('clones deeply', () => {
    const score = createDemoScore();
    const copy = cloneScore(score);
    copy.tracks[0].notes[0].lyric = 'changed';
    expect(score.tracks[0].notes[0].lyric).not.toBe('changed');
  });
});
