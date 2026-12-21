import type { Score } from '@duoscore/core';
import { createAudioContext, WebAudioSynth, type InstrumentSource } from './instrument';
import {
  beatOfTimelineNote,
  buildTimeline,
  normalizeLoopRange,
  noteIndexAtTimelineBeat,
  type PlaybackTransformer,
  type Timeline,
} from './timeline';

export interface LoopRange {
  /** Inclusive note index. */
  start: number;
  /** Exclusive note index. */
  end: number;
}

export interface PlayerEvents {
  play: () => void;
  pause: () => void;
  stop: () => void;
  end: () => void;
  loop: (iteration: number) => void;
  cursor: (noteIndex: number | null, beat: number) => void;
  stateChange: (playing: boolean) => void;
  rateChange: (rate: number) => void;
  loopChange: (range: LoopRange | null) => void;
}

export type PlayerEventName = keyof PlayerEvents;

export interface PlayerOptions {
  audioContext?: AudioContext;
  /** Inject a custom instrument instance or factory (e.g. a SoundFont sampler). */
  source?: InstrumentSource | ((ctx: AudioContext) => InstrumentSource);
  trackIndex?: number;
  rate?: number;
  /** Loop range in note indices. */
  loop?: LoopRange | null;
  lookaheadMs?: number;
  intervalMs?: number;
  leadInMs?: number;
  /** Optional plugin playback transformers applied after base timeline construction. */
  playbackTransformers?: PlaybackTransformer[];
}

const EMPTY_TIMELINE: Timeline = { notes: [], events: [], totalBeats: 0, tempo: 100 };
const MIN_RATE = 0.25;
const MAX_RATE = 3;

interface InternalLoop {
  start: number;
  end: number;
  startBeat: number;
  endBeat: number;
}

/**
 * Audio-context driven score player.
 *
 * Audio events are scheduled ahead of time against AudioContext.currentTime;
 * the visual cursor is derived from the same clock, so highlight and audio
 * stay in sync. A 25ms timer schedules a 200ms lookahead window (never a
 * setTimeout chain per note).
 */
export class ScorePlayer {
  private readonly options: PlayerOptions;
  private readonly listeners = new Map<PlayerEventName, Set<(...args: never[]) => void>>();

  private ctx: AudioContext | null = null;
  private source: InstrumentSource | null = null;
  private ownsContext = false;
  private ownsSource = false;

  private score: Score | null = null;
  private trackIndex: number;
  private playbackTransformers: PlaybackTransformer[];
  private timeline: Timeline = EMPTY_TIMELINE;
  private rate: number;
  private loop: InternalLoop | null = null;

  private positionBeat = 0;
  private playing = false;
  private startU = 0;
  private startCtxTime = 0;
  private scheduledThroughU = 0;
  private lastLoopIteration = 0;
  private lastCursor: number | null | undefined = undefined;

  private timer: ReturnType<typeof setInterval> | null = null;
  private rafId: number | null = null;

  constructor(options: PlayerOptions = {}) {
    this.options = options;
    this.trackIndex = options.trackIndex ?? 0;
    this.rate = clampRate(options.rate ?? 1);
    this.playbackTransformers = [...(options.playbackTransformers ?? [])];
  }

  // ---------------------------------------------------------------------------
  // Score loading
  // ---------------------------------------------------------------------------

  setScore(score: Score, trackIndex = this.trackIndex): void {
    if (this.playing) this.haltWithoutEvents();
    this.score = score;
    this.trackIndex = trackIndex;
    this.timeline = buildTimeline(score, trackIndex, this.playbackTransformers);
    this.positionBeat = 0;
    this.lastCursor = undefined;
    if (this.loop) {
      const normalized = normalizeLoopRange(this.timeline.notes, this.loop);
      this.loop = normalized ? this.makeInternalLoop(normalized) : null;
      this.emit('loopChange', this.getLoop());
    }
  }

  /** Replace plugin playback transformers and rebuild the current timeline. */
  setPlaybackTransformers(transformers: PlaybackTransformer[]): void {
    this.playbackTransformers = [...transformers];
    if (!this.score) return;
    const wasPlaying = this.playing;
    const beat = wasPlaying ? this.currentTimelineBeatNow() : this.positionBeat;
    if (wasPlaying) this.pause();
    this.timeline = buildTimeline(this.score, this.trackIndex, this.playbackTransformers);
    this.positionBeat = Math.min(beat, this.timeline.totalBeats);
    this.lastCursor = undefined;
    if (this.loop) {
      const normalized = normalizeLoopRange(this.timeline.notes, this.loop);
      this.loop = normalized ? this.makeInternalLoop(normalized) : null;
    }
    if (wasPlaying) this.play();
  }

  getScore(): Score | null {
    return this.score;
  }

  setTrack(index: number): void {
    if (index === this.trackIndex) return;
    this.trackIndex = index;
    if (this.score) {
      this.timeline = buildTimeline(this.score, this.trackIndex, this.playbackTransformers);
      this.positionBeat = 0;
      this.lastCursor = undefined;
    }
  }

  getTimeline(): Timeline {
    return this.timeline;
  }

  // ---------------------------------------------------------------------------
  // Transport
  // ---------------------------------------------------------------------------

  play(fromNoteIndex?: number): void {
    if (fromNoteIndex !== undefined) this.seekToNote(fromNoteIndex);
    if (this.playing) return;
    if (this.timeline.totalBeats <= 0 || this.timeline.notes.length === 0) return;

    try {
      this.ensureAudio();
    } catch {
      return;
    }
    if (!this.ctx || !this.source) return;
    if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      void this.ctx.resume().catch(() => undefined);
    }

    let startBeat = this.positionBeat;
    if (this.loop) {
      if (startBeat < this.loop.startBeat || startBeat >= this.loop.endBeat) startBeat = this.loop.startBeat;
    } else if (startBeat >= this.timeline.totalBeats || startBeat < 0) {
      startBeat = 0;
    }

    this.playing = true;
    this.beginSegment(startBeat, this.options.leadInMs ?? 60);
    this.emit('play');
    this.emit('stateChange', true);
    this.tick();
    this.startTimer();
    this.startRaf();
  }

  pause(): void {
    if (!this.playing) return;
    const beat = this.currentTimelineBeatNow();
    this.positionBeat = beat;
    this.playing = false;
    this.clearScheduling();
    this.source?.allNotesOff?.();
    this.lastCursor = null;
    this.emit('cursor', null, beat);
    this.emit('pause');
    this.emit('stateChange', false);
  }

  stop(): void {
    const wasPlaying = this.playing;
    this.playing = false;
    this.clearScheduling();
    this.source?.allNotesOff?.();
    this.positionBeat = 0;
    this.lastCursor = null;
    this.emit('cursor', null, 0);
    this.emit('stop');
    if (wasPlaying) this.emit('stateChange', false);
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  isPlaying(): boolean {
    return this.playing;
  }

  /**
   * Play a short standalone preview tone (for note-input feedback) without
   * changing the timeline, transport position or playing state.
   */
  previewNote(pitch: number, durationSeconds = 0.25, velocity = 0.72): void {
    if (!Number.isFinite(pitch) || pitch < 0) return;
    try {
      this.ensureAudio();
    } catch {
      return;
    }
    if (!this.ctx || !this.source) return;
    if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      void this.ctx.resume().catch(() => undefined);
    }
    const duration = Number.isFinite(durationSeconds) ? Math.max(0.05, durationSeconds) : 0.25;
    this.source.noteOn(pitch, this.ctx.currentTime + 0.005, duration, velocity);
  }

  seekToNote(noteIndex: number): void {
    const maxIndex = Math.max(0, this.timeline.notes.length - 1);
    const index = Math.max(0, Math.min(maxIndex, Math.trunc(noteIndex)));
    if (this.timeline.notes.length === 0) return;
    const beat = beatOfTimelineNote(this.timeline, index);
    this.seekBeatInternal(beat, true);
  }

  seekToBeat(beat: number): void {
    const clamped = Math.max(0, Math.min(this.timeline.totalBeats, beat));
    this.seekBeatInternal(clamped, false);
  }

  getPositionBeat(): number {
    if (this.playing && this.ctx) return this.currentTimelineBeatNow();
    return this.positionBeat;
  }

  getCurrentNoteIndex(): number | null {
    if (this.timeline.notes.length === 0) return null;
    return noteIndexAtTimelineBeat(this.timeline, this.getPositionBeat());
  }

  getDurationBeats(): number {
    return this.timeline.totalBeats;
  }

  getDurationSeconds(): number {
    const tempo = this.timeline.tempo || 100;
    return (this.timeline.totalBeats * 60) / tempo;
  }

  // ---------------------------------------------------------------------------
  // Rate & loop
  // ---------------------------------------------------------------------------

  getRate(): number {
    return this.rate;
  }

  setRate(rate: number): void {
    const next = clampRate(rate);
    if (Math.abs(next - this.rate) < 1e-9) return;
    const wasPlaying = this.playing;
    const beat = wasPlaying ? this.currentTimelineBeatNow() : this.positionBeat;
    this.rate = next;
    this.emit('rateChange', next);
    if (wasPlaying) {
      this.source?.allNotesOff?.();
      this.playing = true;
      this.beginSegment(beat, 30);
      this.tick();
      this.startTimer();
      this.startRaf();
    }
  }

  setLoop(range: LoopRange | null): void {
    if (!range) {
      this.loop = null;
    } else {
      const normalized = normalizeLoopRange(this.timeline.notes, range);
      this.loop = normalized ? this.makeInternalLoop(normalized) : null;
    }
    this.emit('loopChange', this.getLoop());
    if (this.playing) {
      const beat = this.currentTimelineBeatNow();
      this.source?.allNotesOff?.();
      this.beginSegment(beat, 30);
      this.tick();
      this.startTimer();
      this.startRaf();
    }
  }

  getLoop(): LoopRange | null {
    if (!this.loop) return null;
    return { start: this.loop.start, end: this.loop.end };
  }

  getLoopBeats(): { start: number; end: number } | null {
    if (!this.loop) return null;
    return { start: this.loop.startBeat, end: this.loop.endBeat };
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------

  on<K extends PlayerEventName>(event: K, handler: PlayerEvents[K]): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as (...args: never[]) => void);
    return () => this.off(event, handler);
  }

  off<K extends PlayerEventName>(event: K, handler: PlayerEvents[K]): void {
    this.listeners.get(event)?.delete(handler as (...args: never[]) => void);
  }

  private emit<K extends PlayerEventName>(event: K, ...args: Parameters<PlayerEvents[K]>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of Array.from(set)) {
      (handler as (...a: Parameters<PlayerEvents[K]>) => void)(...args);
    }
  }

  // ---------------------------------------------------------------------------
  // Scheduling internals
  // ---------------------------------------------------------------------------

  /** Advance scheduling + cursor. Called by the 25ms timer; public for deterministic tests. */
  tick(): void {
    if (!this.playing || !this.ctx) return;
    this.scheduleWindow();
    this.updatePosition();
  }

  private ensureAudio(): void {
    if (this.ctx) return;
    if (this.options.audioContext) {
      this.ctx = this.options.audioContext;
      this.ownsContext = false;
    } else {
      this.ctx = createAudioContext();
      this.ownsContext = true;
    }
    if (this.options.source) {
      if (typeof this.options.source === 'function') {
        this.source = this.options.source(this.ctx);
        this.ownsSource = true;
      } else {
        this.source = this.options.source;
        this.ownsSource = false;
      }
    } else {
      this.source = new WebAudioSynth(this.ctx);
      this.ownsSource = true;
    }
  }

  private beatsPerSecond(): number {
    const tempo = this.timeline.tempo > 0 ? this.timeline.tempo : 100;
    return (tempo * this.rate) / 60;
  }

  private currentU(now: number): number {
    const elapsed = Math.max(0, now - this.startCtxTime);
    return this.startU + elapsed * this.beatsPerSecond();
  }

  private startUForBeat(beat: number): number {
    if (this.loop) {
      const len = this.loop.endBeat - this.loop.startBeat;
      if (len <= 0) return 0;
      let b = beat;
      if (b < this.loop.startBeat || b >= this.loop.endBeat) b = this.loop.startBeat;
      const rel = (((b - this.loop.startBeat) % len) + len) % len;
      return this.loop.startBeat + rel;
    }
    return Math.max(0, Math.min(this.timeline.totalBeats, beat));
  }

  private beginSegment(beat: number, leadInMs: number): void {
    if (!this.ctx) return;
    this.startU = this.startUForBeat(beat);
    this.startCtxTime = this.ctx.currentTime + Math.max(0, leadInMs) / 1000;
    this.scheduledThroughU = this.startU - 1e-9;
    this.lastLoopIteration = 0;
  }

  private scheduleWindow(): void {
    if (!this.ctx || !this.source || !this.playing) return;
    const now = this.ctx.currentTime;
    const bps = this.beatsPerSecond();
    const currentU = this.currentU(now);
    const lookaheadBeats = ((this.options.lookaheadMs ?? 200) / 1000) * bps;
    const windowStart = this.scheduledThroughU;
    const windowEnd = currentU + lookaheadBeats + 1e-6;
    if (windowEnd <= windowStart + 1e-12) return;

    const source = this.source;
    const startCtxTime = this.startCtxTime;
    const startU = this.startU;

    if (this.loop) {
      const L0 = this.loop.startBeat;
      const L1 = this.loop.endBeat;
      const len = L1 - L0;
      if (len <= 0) return;
      for (const ev of this.timeline.events) {
        if (ev.startBeat < L0 - 1e-9 || ev.startBeat >= L1 - 1e-9) continue;
        let k = Math.ceil((windowStart - ev.startBeat) / len - 1e-12);
        if (k < 0) k = 0;
        let occurrence = ev.startBeat + k * len;
        if (occurrence < windowStart - 1e-7) occurrence += len;
        while (occurrence < windowEnd) {
          const when = startCtxTime + (occurrence - startU) / bps;
          const duration = ev.durationBeats / bps;
          const mainWhen = Math.max(when, now + 0.001);
          if (ev.gracePitch !== undefined) {
            const graceDuration = Math.max(0.02, Math.min(0.12, (ev.graceDurationBeats ?? 0.125) / bps));
            const graceWhen = Math.max(mainWhen - graceDuration, now + 0.001);
            source.noteOn(ev.gracePitch, graceWhen, Math.max(0.02, mainWhen - graceWhen), 0.65);
          }
          source.noteOn(ev.pitch, mainWhen, duration, ev.velocity ?? 0.8);
          occurrence += len;
        }
      }
    } else {
      const total = this.timeline.totalBeats;
      for (const ev of this.timeline.events) {
        const U = ev.startBeat;
        if (U < windowStart - 1e-7 || U >= windowEnd) continue;
        if (U >= total) continue;
        const when = startCtxTime + (U - startU) / bps;
        const duration = Math.min(ev.durationBeats, total - U) / bps;
        const mainWhen = Math.max(when, now + 0.001);
        if (ev.gracePitch !== undefined) {
          const graceDuration = Math.max(0.02, Math.min(0.12, (ev.graceDurationBeats ?? 0.125) / bps));
          const graceWhen = Math.max(mainWhen - graceDuration, now + 0.001);
          source.noteOn(ev.gracePitch, graceWhen, Math.max(0.02, mainWhen - graceWhen), 0.65);
        }
        source.noteOn(ev.pitch, mainWhen, duration, ev.velocity ?? 0.8);
      }
    }
    this.scheduledThroughU = windowEnd;
  }

  private updatePosition(): void {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime;
    const u = this.currentU(now);
    let timelineBeat: number;

    if (this.loop) {
      const { startBeat, endBeat } = this.loop;
      const len = endBeat - startBeat;
      if (len <= 0) {
        this.finish();
        return;
      }
      const rel = u - startBeat;
      const iteration = Math.floor(rel / len + 1e-9);
      timelineBeat = startBeat + (((rel % len) + len) % len);
      if (iteration > this.lastLoopIteration) {
        this.lastLoopIteration = iteration;
        this.emit('loop', iteration);
      }
      this.positionBeat = timelineBeat;
    } else {
      if (u >= this.timeline.totalBeats - 1e-6) {
        this.finish();
        return;
      }
      timelineBeat = Math.max(0, u);
      this.positionBeat = timelineBeat;
    }

    const noteIndex = noteIndexAtTimelineBeat(this.timeline, timelineBeat);
    if (noteIndex !== this.lastCursor) {
      this.lastCursor = noteIndex;
      this.emit('cursor', noteIndex, timelineBeat);
    }
  }

  private currentTimelineBeatNow(): number {
    if (!this.ctx) return this.positionBeat;
    const u = this.currentU(this.ctx.currentTime);
    if (this.loop) {
      const len = this.loop.endBeat - this.loop.startBeat;
      if (len <= 0) return this.loop.startBeat;
      const rel = u - this.loop.startBeat;
      return this.loop.startBeat + (((rel % len) + len) % len);
    }
    return Math.max(0, Math.min(this.timeline.totalBeats, u));
  }

  private seekBeatInternal(beat: number, fromNote: boolean): void {
    if (this.playing) {
      this.source?.allNotesOff?.();
      this.beginSegment(beat, 30);
      this.tick();
      this.startTimer();
      this.startRaf();
    } else {
      this.positionBeat = fromNote ? beat : Math.max(0, Math.min(this.timeline.totalBeats, beat));
      const idx = noteIndexAtTimelineBeat(this.timeline, this.positionBeat);
      this.lastCursor = idx;
      this.emit('cursor', idx, this.positionBeat);
    }
  }

  private makeInternalLoop(range: LoopRange): InternalLoop | null {
    const startNote = this.timeline.notes[range.start];
    const endNote = this.timeline.notes[range.end - 1];
    if (!startNote || !endNote) return null;
    if (endNote.endBeat <= startNote.startBeat) return null;
    return {
      start: range.start,
      end: range.end,
      startBeat: startNote.startBeat,
      endBeat: endNote.endBeat,
    };
  }

  private finish(): void {
    this.playing = false;
    this.clearScheduling();
    this.source?.allNotesOff?.();
    this.positionBeat = 0;
    this.lastCursor = null;
    this.emit('cursor', null, 0);
    this.emit('end');
    this.emit('stateChange', false);
  }

  private haltWithoutEvents(): void {
    this.playing = false;
    this.clearScheduling();
    this.source?.allNotesOff?.();
    this.positionBeat = 0;
    this.lastCursor = null;
  }

  private clearScheduling(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.rafId !== null) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private startTimer(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => this.tick(), Math.max(5, this.options.intervalMs ?? 25));
  }

  private startRaf(): void {
    if (this.rafId !== null) return;
    if (typeof requestAnimationFrame !== 'function') return;
    const loop = () => {
      if (!this.playing) {
        this.rafId = null;
        return;
      }
      this.updatePosition();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  dispose(): void {
    this.haltWithoutEvents();
    if (this.ownsSource) this.source?.dispose?.();
    else this.source?.allNotesOff?.();
    if (this.ownsContext && this.ctx && typeof this.ctx.close === 'function') {
      void this.ctx.close().catch(() => undefined);
    }
    this.listeners.clear();
    this.ctx = null;
    this.source = null;
    this.score = null;
    this.timeline = EMPTY_TIMELINE;
  }
}

function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  return Math.min(MAX_RATE, Math.max(MIN_RATE, rate));
}
