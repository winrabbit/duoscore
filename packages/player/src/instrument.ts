import { midiToFrequency } from '@duoscore/core';

/** Pluggable sound source. `when` and `durationSeconds` are in AudioContext time. */
export interface InstrumentSource {
  noteOn(pitch: number, when: number, durationSeconds: number, velocity?: number): void;
  /** Stop all currently sounding / scheduled notes immediately. */
  allNotesOff?(): void;
  dispose?(): void;
}

export interface SynthOptions {
  /** Master volume 0..1. */
  volume?: number;
  waveform?: OscillatorType;
}

/**
 * Zero-dependency Web Audio synthesizer.
 * Two oscillators per note through a soft ADSR envelope.
 */
export class WebAudioSynth implements InstrumentSource {
  private readonly ctx: AudioContext;
  private readonly master: GainNode;
  private readonly waveform: OscillatorType;
  private readonly volume: number;
  private readonly voices = new Set<{ osc: OscillatorNode; harmonic: OscillatorNode; gain: GainNode }>();

  constructor(ctx: AudioContext, options: SynthOptions = {}) {
    this.ctx = ctx;
    this.volume = Math.max(0, Math.min(1, options.volume ?? 0.8));
    this.waveform = options.waveform ?? 'triangle';
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);
  }

  noteOn(pitch: number, when: number, durationSeconds: number, velocity = 0.8): void {
    const ctx = this.ctx;
    const start = Math.max(when, ctx.currentTime);
    const duration = Math.max(0.06, durationSeconds);
    const frequency = midiToFrequency(pitch);
    const peak = Math.max(0.0002, Math.min(0.5, velocity * 0.32));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, peak * 0.55),
      start + Math.min(0.16, Math.max(0.04, duration * 0.35)),
    );
    const releaseStart = start + Math.max(0.05, duration - 0.04);
    gain.gain.setTargetAtTime(0.0001, releaseStart, 0.035);
    gain.connect(this.master);

    const osc = ctx.createOscillator();
    osc.type = this.waveform;
    osc.frequency.value = frequency;
    const harmonic = ctx.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.value = frequency * 2;
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.18;

    osc.connect(gain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(gain);

    const stopAt = start + duration + 0.26;
    osc.start(start);
    harmonic.start(start);
    osc.stop(stopAt);
    harmonic.stop(stopAt);

    const voice = { osc, harmonic, gain };
    this.voices.add(voice);
    osc.onended = () => {
      this.voices.delete(voice);
      try {
        osc.disconnect();
        harmonic.disconnect();
        harmonicGain.disconnect();
        gain.disconnect();
      } catch {
        /* already disconnected */
      }
    };
  }

  allNotesOff(): void {
    for (const voice of Array.from(this.voices)) {
      try {
        voice.osc.stop();
        voice.harmonic.stop();
      } catch {
        /* may not have started yet */
      }
      try {
        voice.gain.gain.cancelScheduledValues(this.ctx.currentTime);
        voice.gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      } catch {
        /* ignore */
      }
      this.voices.delete(voice);
    }
  }

  dispose(): void {
    this.allNotesOff();
    try {
      this.master.disconnect();
    } catch {
      /* ignore */
    }
  }
}

/** Create a Web Audio context, handling prefixed Safari implementations. */
export function createAudioContext(): AudioContext {
  const Ctor =
    (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
      .AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) throw new Error('Web Audio API is not available in this environment');
  return new Ctor();
}
