import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDemoScore, createEmptyScore, createNote, createRest } from '@duoscore/core';
import {
  ScorePlayer,
  buildTimeline,
  expandLoopRange,
  normalizeLoopRange,
  noteIndexAtTimelineBeat,
  type InstrumentSource,
} from '../src';

class FakeContext {
  currentTime = 0;
  state: AudioContextState = 'running';
  destination = {} as AudioDestinationNode;
  resume = vi.fn(async () => undefined);
  close = vi.fn(async () => undefined);
}

interface RecordedNote {
  pitch: number;
  when: number;
  duration: number;
  velocity: number;
}

function createFakeSource() {
  const notes: RecordedNote[] = [];
  let allOffCalls = 0;
  const source: InstrumentSource = {
    noteOn(pitch, when, duration, velocity = 0.8) {
      notes.push({ pitch, when, duration, velocity });
    },
    allNotesOff() {
      allOffCalls++;
    },
  };
  return {
    source,
    notes,
    getAllOffCalls: () => allOffCalls,
  };
}

function setup(
  score = buildDemoScore(
    0,
    [
      { degree: 1, duration: 1 },
      { degree: 2, duration: 1 },
      { degree: 3, duration: 1 },
      { degree: 4, duration: 1 },
    ],
    { tempo: 120 },
  ),
) {
  const ctx = new FakeContext();
  const fake = createFakeSource();
  const player = new ScorePlayer({
    audioContext: ctx as unknown as AudioContext,
    source: fake.source,
    lookaheadMs: 200,
    intervalMs: 25,
    leadInMs: 0,
  });
  player.setScore(score);
  return { ctx, fake, player, score };
}

function advance(ctx: FakeContext, ms: number, step = 25): void {
  const remaining = ms % step;
  const full = ms - remaining;
  for (let passed = 0; passed < full; passed += step) {
    ctx.currentTime += step / 1000;
    vi.advanceTimersByTime(step);
  }
  if (remaining > 0) {
    ctx.currentTime += remaining / 1000;
    vi.advanceTimersByTime(remaining);
  }
}

describe('timeline', () => {
  it('builds notes and merges tied notes into one sounding event', () => {
    const score = createEmptyScore({
      tracks: [
        {
          name: 'M',
          notes: [
            createNote(60, 1),
            createNote(62, 0.5, { tie: true }),
            createNote(62, 0.5),
            createRest(1),
            createNote(64, 1),
          ],
        },
      ],
    });
    const timeline = buildTimeline(score);
    expect(timeline.totalBeats).toBe(4);
    expect(timeline.notes).toHaveLength(5);
    expect(timeline.events).toHaveLength(3);
    expect(timeline.events[1]).toMatchObject({ pitch: 62, startBeat: 1, durationBeats: 1, noteIndices: [1, 2] });
    expect(timeline.events[2].pitch).toBe(64);
    expect(timeline.notes[3].isRest).toBe(true);
  });

  it('expands loop ranges across ties', () => {
    const notes = [createNote(60, 1), createNote(62, 1, { tie: true }), createNote(62, 1), createNote(64, 1)];
    expect(expandLoopRange(notes, 2, 3)).toEqual({ start: 1, end: 3 });
    expect(expandLoopRange(notes, 1, 2)).toEqual({ start: 1, end: 3 });
    expect(expandLoopRange(notes, 3, 4)).toEqual({ start: 3, end: 4 });
    expect(normalizeLoopRange(notes, { start: 2, end: 2 })).toBeNull();
    expect(normalizeLoopRange(notes, null)).toBeNull();
  });

  it('finds the note at a timeline beat', () => {
    const { player } = setup();
    const timeline = player.getTimeline();
    expect(noteIndexAtTimelineBeat(timeline, 0)).toBe(0);
    expect(noteIndexAtTimelineBeat(timeline, 1.5)).toBe(1);
    expect(noteIndexAtTimelineBeat(timeline, 8)).toBeNull();
  });
});

describe('ScorePlayer scheduling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('applies plugin playback transformers, uses velocity and isolates failures', () => {
    const { fake, player } = setup();
    player.setPlaybackTransformers([
      {
        id: 'transpose',
        transform: (events) => events.map((event) => ({ ...event, pitch: event.pitch + 12, velocity: 0.3 })),
      },
      {
        id: 'double',
        transform: (events) =>
          events.flatMap((event) => [
            event,
            {
              ...event,
              pitch: event.pitch - 2,
              startBeat: event.startBeat + event.durationBeats / 2,
              durationBeats: event.durationBeats / 2,
              endBeat: event.startBeat + event.durationBeats,
            },
          ]),
      },
      {
        id: 'broken',
        transform: () => {
          throw new Error('boom');
        },
      },
    ]);
    expect(player.getTimeline().events).toHaveLength(8);
    expect(player.getTimeline().events[0].pitch).toBe(72);
    expect(player.getTimeline().events[0].velocity).toBe(0.3);
    player.play();
    expect(fake.notes[0].pitch).toBe(72);
    expect(fake.notes[0].velocity).toBe(0.3);

    // Invalid transformer output is discarded instead of breaking playback.
    player.setPlaybackTransformers([
      { id: 'invalid', transform: () => [{ pitch: Number.NaN, startBeat: 0, durationBeats: 1 } as never] },
    ]);
    expect(player.getTimeline().events).toHaveLength(4);
  });

  it('previews a single note without changing transport state', () => {
    const { ctx, fake, player } = setup();
    player.previewNote(64, 0.2, 0.5);
    expect(fake.notes).toHaveLength(1);
    expect(fake.notes[0].pitch).toBe(64);
    expect(fake.notes[0].duration).toBe(0.2);
    expect(fake.notes[0].when).toBeCloseTo(ctx.currentTime + 0.005, 5);
    expect(player.isPlaying()).toBe(false);
    player.previewNote(-1);
    expect(fake.notes).toHaveLength(1);
  });

  it('schedules notes ahead using AudioContext time', () => {
    const { ctx, fake, player } = setup();
    player.play();
    // First tick schedules notes within the 200ms lookahead (at 120bpm -> 0.4 beats)
    expect(fake.notes.length).toBeGreaterThanOrEqual(1);
    expect(fake.notes[0].pitch).toBe(60);
    expect(fake.notes[0].when).toBeCloseTo(0, 2);
    expect(fake.notes[0].duration).toBeCloseTo(0.5, 5);
    // Advance 1.4s so the 200ms lookahead reaches the fourth quarter note at 1.5s
    advance(ctx, 1400);
    expect(new Set(fake.notes.map((n) => n.pitch))).toEqual(new Set([60, 62, 64, 65]));
    expect(fake.notes.map((n) => n.when)).toEqual([
      expect.closeTo(0, 2),
      expect.closeTo(0.5, 2),
      expect.closeTo(1.0, 2),
      expect.closeTo(1.5, 2),
    ]);
    expect(fake.notes.every((n) => Math.abs(n.duration - 0.5) < 1e-6)).toBe(true);
  });

  it('emits cursor events aligned with the AudioContext clock and ends after the score', () => {
    const { ctx, player } = setup();
    const cursors: Array<number | null> = [];
    const events: string[] = [];
    player.on('cursor', (idx) => cursors.push(idx));
    player.on('end', () => events.push('end'));
    player.on('stateChange', (playing) => events.push(`state:${playing}`));

    player.play();
    expect(cursors[0]).toBe(0);
    advance(ctx, 500); // beat 1 at 120bpm
    expect(cursors[cursors.length - 1]).toBe(1);
    advance(ctx, 500);
    expect(cursors[cursors.length - 1]).toBe(2);
    advance(ctx, 1000); // past end (total 2s)
    expect(events).toContain('end');
    expect(events).toContain('state:false');
    expect(player.isPlaying()).toBe(false);
    expect(player.getPositionBeat()).toBe(0);
  });

  it('loops a selected range and emits loop events on each wrap', () => {
    const { ctx, fake, player } = setup();
    player.setLoop({ start: 1, end: 3 }); // notes 2 and 3 (beats 1..3)
    expect(player.getLoop()).toEqual({ start: 1, end: 3 });
    const loopEvents: number[] = [];
    player.on('loop', (iteration) => loopEvents.push(iteration));
    player.play();
    expect(fake.notes[0].pitch).toBe(62);
    expect(fake.notes[0].when).toBeCloseTo(0, 2);
    advance(ctx, 1400); // loop length = 2 beats = 1s at 120bpm; lookahead schedules 2nd wrap
    expect(loopEvents.length).toBeGreaterThanOrEqual(1);
    // Notes 62, 64, 62, 64 ... scheduled across loop boundary
    const pitches = fake.notes.map((n) => n.pitch);
    expect(pitches.slice(0, 4)).toEqual([62, 64, 62, 64]);
    expect(player.isPlaying()).toBe(true);
  });

  it('applies playback rate to note durations and spacing', () => {
    const { ctx, fake, player } = setup();
    player.setRate(2);
    expect(player.getRate()).toBe(2);
    player.play();
    advance(ctx, 600);
    expect(fake.notes[0].duration).toBeCloseTo(0.25, 5);
    expect(fake.notes[1].when).toBeCloseTo(0.25, 3);
    advance(ctx, 1000);
    expect(player.isPlaying()).toBe(false);
  });

  it('changes rate mid-playback without losing position', () => {
    const { ctx, fake, player } = setup();
    const cursors: Array<number | null> = [];
    player.on('cursor', (idx) => cursors.push(idx));
    player.play();
    advance(ctx, 250); // middle of note 0 (at 120bpm)
    player.setRate(0.5);
    expect(player.getRate()).toBe(0.5);
    const countAfterRateChange = fake.notes.length;
    advance(ctx, 250);
    // Next notes now half speed: note 1 (beat 1) at 0.5x = 2s per beat
    advance(ctx, 2000);
    const newNotes = fake.notes.slice(countAfterRateChange);
    expect(newNotes.some((n) => n.pitch === 62)).toBe(true);
    // At 0.5x and 120bpm, one quarter note lasts 1 second instead of 0.5s
    expect(newNotes.every((n) => n.duration >= 0.99)).toBe(true);
    expect(cursors).toContain(0);
  });

  it('pauses, resumes from position, seeks and stops', () => {
    const { ctx, fake, player } = setup();
    const events: string[] = [];
    player.on('pause', () => events.push('pause'));
    player.on('play', () => events.push('play'));
    player.on('stop', () => events.push('stop'));

    player.play();
    advance(ctx, 500);
    player.pause();
    expect(player.isPlaying()).toBe(false);
    const pausedBeat = player.getPositionBeat();
    expect(pausedBeat).toBeCloseTo(1, 1);
    const countAfterPause = fake.notes.length;
    advance(ctx, 500);
    expect(fake.notes.length).toBe(countAfterPause);
    expect(player.getPositionBeat()).toBeCloseTo(1, 1);

    player.play();
    advance(ctx, 300);
    expect(fake.notes.some((n) => n.pitch === 62)).toBe(true);
    player.stop();
    expect(player.isPlaying()).toBe(false);
    expect(player.getPositionBeat()).toBe(0);
    expect(events).toEqual(expect.arrayContaining(['play', 'pause', 'stop']));

    player.seekToNote(2);
    expect(player.getPositionBeat()).toBeCloseTo(2, 5);
    expect(player.getCurrentNoteIndex()).toBe(2);
  });

  it('does not lose notes when seeking while playing', () => {
    const { ctx, fake, player } = setup();
    player.play();
    advance(ctx, 100);
    fake.notes.length = 0;
    player.seekToNote(2);
    advance(ctx, 50);
    expect(fake.notes.some((n) => n.pitch === 64)).toBe(true);
  });

  it('loops a short phrase 100 times without scheduling drift or accumulating listeners/timers', () => {
    const score = buildDemoScore(
      0,
      [
        { degree: 1, duration: 1 },
        { degree: 2, duration: 1 },
      ],
      { tempo: 120 },
    );
    const ctx = new FakeContext();
    const fake = createFakeSource();
    const player = new ScorePlayer({
      audioContext: ctx as unknown as AudioContext,
      source: fake.source,
      lookaheadMs: 200,
      intervalMs: 25,
      leadInMs: 0,
    });
    player.setScore(score);
    const loops: number[] = [];
    player.on('loop', (iteration) => loops.push(iteration));
    player.setLoop({ start: 0, end: 2 }); // 2 beats = 1s at 120bpm
    player.play();
    advance(ctx, 100_000); // 100 full loops
    expect(loops.length).toBeGreaterThanOrEqual(99);
    expect(player.isPlaying()).toBe(true);
    // Two notes per loop (+ lookahead into the next loop), no duplicate scheduling blow-up
    const pitchCounts = fake.notes.reduce<Record<number, number>>((acc, note) => {
      acc[note.pitch] = (acc[note.pitch] ?? 0) + 1;
      return acc;
    }, {});
    expect(pitchCounts[60]).toBeGreaterThanOrEqual(100);
    expect(pitchCounts[62]).toBeGreaterThanOrEqual(100);
    expect(fake.notes.length).toBeLessThan(220);
    expect(fake.notes.length).toBeGreaterThan(195);
    player.dispose();
  });

  it('cleans up timers on dispose', () => {
    const { ctx, player } = setup();
    player.play();
    advance(ctx, 100);
    player.dispose();
    const cursor = vi.fn();
    player.on('cursor', cursor);
    advance(ctx, 1000);
    expect(cursor).not.toHaveBeenCalled();
  });

  it('handles empty scores gracefully', () => {
    const { player } = setup(createEmptyScore());
    player.play();
    expect(player.isPlaying()).toBe(false);
    expect(player.getLoop()).toBeNull();
  });
});
