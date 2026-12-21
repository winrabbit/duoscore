import { createEmptyScore, createNote, createRest, normalizeKey, type Note, type Score } from '@duoscore/core';
import { buildTimeline, type PlaybackTransformer } from '@duoscore/player';

const DEFAULT_DIVISION = 480;

const FIFTHS_BY_KEY: Record<number, number> = {
  0: 0,
  7: 1,
  2: 2,
  9: 3,
  4: 4,
  11: 5,
  6: 6,
  1: 7,
  5: -1,
  10: -2,
  3: -3,
  8: -4,
};

const KEY_BY_FIFTHS: Record<number, number> = {
  0: 0,
  1: 7,
  2: 2,
  3: 9,
  4: 4,
  5: 11,
  6: 6,
  7: 1,
  [-1]: 5,
  [-2]: 10,
  [-3]: 3,
  [-4]: 8,
};

function encodeVLQ(value: number): number[] {
  let remaining = Math.max(0, Math.floor(value));
  const bytes = [remaining & 0x7f];
  remaining = Math.floor(remaining / 128);
  while (remaining > 0) {
    bytes.unshift((remaining & 0x7f) | 0x80);
    remaining = Math.floor(remaining / 128);
  }
  return bytes;
}

function uint16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

function uint32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

function textBytes(text: string): number[] {
  return Array.from(new TextEncoder().encode(text));
}

function chunk(id: string, data: number[]): number[] {
  return [...textBytes(id), ...uint32(data.length), ...data];
}

interface MidiEvent {
  tick: number;
  order: number;
  bytes: number[];
}

function renderTrack(events: MidiEvent[], endTick: number): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body: number[] = [];
  let lastTick = 0;
  for (const event of sorted) {
    const delta = Math.max(0, Math.round(event.tick) - lastTick);
    body.push(...encodeVLQ(delta), ...event.bytes);
    lastTick = Math.max(lastTick, Math.round(event.tick));
  }
  const trailingDelta = endTick > lastTick ? endTick - lastTick : 0;
  body.push(...encodeVLQ(trailingDelta), 0xff, 0x2f, 0x00);
  return chunk('MTrk', body);
}

function metaTrack(score: Score): number[] {
  const events: MidiEvent[] = [];
  events.push({
    tick: 0,
    order: 0,
    bytes: [0xff, 0x03, ...encodeVLQ(textBytes('DuoScore').length), ...textBytes('DuoScore')],
  });

  const usPerQuarter = Math.round(60_000_000 / Math.max(20, score.tempo));
  events.push({
    tick: 0,
    order: 1,
    bytes: [0xff, 0x51, 0x03, (usPerQuarter >> 16) & 0xff, (usPerQuarter >> 8) & 0xff, usPerQuarter & 0xff],
  });

  const [numerator, denominator] = score.timeSignature;
  const denPow = Math.max(0, Math.round(Math.log2(denominator)));
  events.push({ tick: 0, order: 2, bytes: [0xff, 0x58, 0x04, numerator & 0xff, denPow & 0xff, 24, 8] });

  const fifths = FIFTHS_BY_KEY[normalizeKey(score.key)] ?? 0;
  events.push({ tick: 0, order: 3, bytes: [0xff, 0x59, 0x02, fifths < 0 ? fifths + 256 : fifths, 0] });

  return renderTrack(events, 0);
}

function noteTrack(
  score: Score,
  trackIndex: number,
  track: { name: string },
  division: number,
  playbackTransformers: PlaybackTransformer[],
): number[] {
  const events: MidiEvent[] = [];
  const name = track.name || 'Track';
  const nameBytes = textBytes(name);
  events.push({ tick: 0, order: 0, bytes: [0xff, 0x03, ...encodeVLQ(nameBytes.length), ...nameBytes] });
  events.push({ tick: 0, order: 0, bytes: [0xc0, 0x00] }); // acoustic grand piano

  const timeline = buildTimeline(score, trackIndex, playbackTransformers);
  let maxTick = 0;
  for (const event of timeline.events) {
    const startTick = Math.round(event.startBeat * division);
    const endTick = Math.max(startTick + 1, Math.round(event.endBeat * division));
    if (event.gracePitch !== undefined) {
      const graceTicks = Math.max(1, Math.round(division * (event.graceDurationBeats ?? 0.125)));
      const graceStart = Math.max(0, startTick - graceTicks);
      const graceEnd = Math.max(graceStart + 1, startTick);
      const gracePitch = Math.max(0, Math.min(127, Math.round(event.gracePitch)));
      events.push({ tick: graceStart, order: 3, bytes: [0x90, gracePitch, 72] });
      events.push({ tick: graceEnd, order: 1, bytes: [0x80, gracePitch, 0] });
      maxTick = Math.max(maxTick, graceEnd);
    }
    const pitch = Math.max(0, Math.min(127, Math.round(event.pitch)));
    const velocity = event.velocity === undefined ? 88 : Math.max(1, Math.min(127, Math.round(event.velocity * 127)));
    events.push({ tick: startTick, order: 2, bytes: [0x90, pitch, velocity] });
    events.push({ tick: endTick, order: 1, bytes: [0x80, pitch, 0] });
    maxTick = Math.max(maxTick, endTick);
  }
  // Include trailing rests in the end-of-track tick so silence can round-trip.
  const trackEnd = Math.max(maxTick, Math.round(timeline.totalBeats * division));
  return renderTrack(events, trackEnd);
}

export interface MidiExportOptions {
  /** Ticks per quarter note (default 480). */
  ticksPerQuarter?: number;
  /** Optional plugin playback transformers (ornaments, octave marks, fermatas, tremolo). */
  playbackTransformers?: PlaybackTransformer[];
}

/**
 * Export a score to a Standard MIDI File (format 1) as bytes.
 * The first track stores tempo, time signature and key signature; each score
 * track becomes its own MIDI track. Tied notes of the same pitch are merged.
 * When `playbackTransformers` are provided, performed events (ornaments,
 * articulations, octave marks, fermatas, tremolo) are written to the file.
 */
export function exportMIDI(score: Score, options: MidiExportOptions = {}): Uint8Array {
  const division = Math.max(24, Math.min(0x7fff, Math.round(options.ticksPerQuarter ?? DEFAULT_DIVISION)));
  const tracks = score.tracks.length > 0 ? score.tracks : [{ name: 'Melody', notes: [] }];
  const transformers = options.playbackTransformers ?? [];
  const chunks: number[][] = [
    metaTrack(score),
    ...tracks.map((track, index) => noteTrack(score, index, track, division, transformers)),
  ];
  const header = chunk('MThd', [...uint16(1), ...uint16(chunks.length), ...uint16(division)]);
  const bytes: number[] = [...header];
  for (const trackChunk of chunks) bytes.push(...trackChunk);
  return Uint8Array.from(bytes);
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

interface ParsedNote {
  pitch: number;
  startTick: number;
  endTick: number;
}

interface ParsedTrack {
  name: string;
  notes: ParsedNote[];
  endTick: number;
}

interface ParseState {
  pos: number;
  lastTick: number;
  runningStatus: number;
}

function readUint16(data: Uint8Array, offset: number): number {
  return (data[offset] << 8) | data[offset + 1];
}

function readUint32(data: Uint8Array, offset: number): number {
  return ((data[offset] << 24) | (data[offset + 1] << 16) | (data[offset + 2] << 8) | data[offset + 3]) >>> 0;
}

function readVLQ(data: Uint8Array, state: ParseState): number {
  let value = 0;
  for (let i = 0; i < 4; i++) {
    if (state.pos >= data.length) throw new Error('Invalid MIDI: truncated variable-length quantity');
    const byte = data[state.pos++];
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) return value;
  }
  return value;
}

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8').decode(bytes).trim();
  } catch {
    return String.fromCharCode(...Array.from(bytes));
  }
}

function parseTrack(
  data: Uint8Array,
  start: number,
  end: number,
  index: number,
): {
  track: ParsedTrack;
  tempo: number | null;
  timeSignature: [number, number] | null;
  key: number | null;
} {
  const state: ParseState = { pos: start, lastTick: 0, runningStatus: 0 };
  const active = new Map<number, number[]>();
  const notes: ParsedNote[] = [];
  let name = `Track ${index + 1}`;
  let tempo: number | null = null;
  let timeSignature: [number, number] | null = null;
  let key: number | null = null;
  let endTick = 0;

  while (state.pos < end) {
    const delta = readVLQ(data, state);
    state.lastTick += delta;
    endTick = Math.max(endTick, state.lastTick);
    if (state.pos >= end) break;
    let status = data[state.pos++];
    if (status < 0x80) {
      if (!state.runningStatus) throw new Error('Invalid MIDI: data byte without status');
      state.pos--;
      status = state.runningStatus;
    }

    if (status === 0xff) {
      if (state.pos >= end) break;
      const metaType = data[state.pos++];
      const length = readVLQ(data, state);
      const metaStart = state.pos;
      const metaEnd = Math.min(end, metaStart + length);
      if (metaType === 0x03) {
        name = decodeText(data.subarray(metaStart, metaEnd)) || name;
      } else if (metaType === 0x51 && length >= 3) {
        const us = (data[metaStart] << 16) | (data[metaStart + 1] << 8) | data[metaStart + 2];
        if (tempo === null && us > 0) tempo = Math.max(20, Math.min(400, Math.round(60_000_000 / us)));
      } else if (metaType === 0x58 && length >= 2) {
        if (timeSignature === null) {
          const numerator = data[metaStart] || 4;
          const denPow = data[metaStart + 1] || 2;
          timeSignature = [numerator, Math.pow(2, denPow)];
        }
      } else if (metaType === 0x59 && length >= 1) {
        const raw = data[metaStart];
        const fifths = raw > 127 ? raw - 256 : raw;
        if (key === null && fifths in KEY_BY_FIFTHS) key = KEY_BY_FIFTHS[fifths];
      }
      state.pos = metaEnd;
      if (metaType === 0x2f) break;
      continue;
    }

    if (status === 0xf0 || status === 0xf7) {
      const length = readVLQ(data, state);
      state.pos = Math.min(end, state.pos + length);
      state.runningStatus = 0;
      continue;
    }

    state.runningStatus = status;
    const eventType = status & 0xf0;
    if (eventType === 0xc0 || eventType === 0xd0) {
      state.pos += 1;
      continue;
    }
    if (state.pos + 2 > end) break;
    const data1 = data[state.pos++];
    const data2 = data[state.pos++];
    if (eventType === 0x90 && data2 > 0) {
      const stack = active.get(data1) ?? [];
      stack.push(state.lastTick);
      active.set(data1, stack);
    } else if (eventType === 0x80 || (eventType === 0x90 && data2 === 0)) {
      const stack = active.get(data1);
      if (stack && stack.length > 0) {
        const noteStart = stack.shift()!;
        notes.push({ pitch: data1, startTick: noteStart, endTick: state.lastTick });
      }
    }
  }

  // Close any dangling note-ons at the end of the track.
  for (const [pitch, stack] of active) {
    for (const noteStart of stack)
      notes.push({ pitch, startTick: noteStart, endTick: Math.max(noteStart + 1, endTick) });
  }

  return { track: { name, notes, endTick }, tempo, timeSignature, key };
}

/** Import a Standard MIDI File (format 0 or 1) into a duoscore Score. */
export function importMIDI(input: ArrayBuffer | Uint8Array | number[]): Score {
  const data =
    input instanceof Uint8Array ? input : input instanceof ArrayBuffer ? new Uint8Array(input) : Uint8Array.from(input);
  if (data.length < 14) throw new Error('Invalid MIDI: file too short');
  const headerId = decodeText(data.subarray(0, 4));
  if (headerId !== 'MThd') throw new Error('Invalid MIDI: missing MThd header');
  const headerLength = readUint32(data, 4);
  if (headerLength < 6) throw new Error('Invalid MIDI: invalid header length');
  const division = readUint16(data, 12);
  if (division & 0x8000) throw new Error('Invalid MIDI: SMPTE time division is not supported');
  if (division === 0) throw new Error('Invalid MIDI: division must be positive');

  let offset = 8 + headerLength;
  let tempo: number | null = null;
  let timeSignature: [number, number] | null = null;
  let key: number | null = null;
  const parsedTracks: ParsedTrack[] = [];
  let trackIndex = 0;

  while (offset + 8 <= data.length) {
    const chunkId = decodeText(data.subarray(offset, offset + 4));
    const length = readUint32(data, offset + 4);
    const start = offset + 8;
    const end = Math.min(data.length, start + length);
    if (chunkId === 'MTrk') {
      const parsed = parseTrack(data, start, end, trackIndex);
      trackIndex++;
      if (parsed.tempo !== null && tempo === null) tempo = parsed.tempo;
      if (parsed.timeSignature !== null && timeSignature === null) timeSignature = parsed.timeSignature;
      if (parsed.key !== null && key === null) key = parsed.key;
      if (parsed.track.notes.length > 0) parsedTracks.push(parsed.track);
    }
    offset = start + length;
  }

  const tracks: Array<{ name: string; notes: Note[] }> = [];
  for (const parsedTrack of parsedTracks) {
    const sorted = [...parsedTrack.notes].sort((a, b) => a.startTick - b.startTick || a.endTick - b.endTick);
    const notes: Note[] = [];
    let cursorTick = 0;
    for (const raw of sorted) {
      if (raw.startTick < cursorTick) continue; // chords/overlaps are reduced to a monophonic line
      if (raw.startTick > cursorTick) {
        notes.push(createRest((raw.startTick - cursorTick) / division));
        cursorTick = raw.startTick;
      }
      const endTick = Math.max(raw.endTick, raw.startTick + 1);
      const duration = (endTick - raw.startTick) / division;
      if (duration > 0) {
        notes.push(createNote(raw.pitch, duration));
        cursorTick = endTick;
      }
    }
    if (parsedTrack.endTick > cursorTick) {
      notes.push(createRest((parsedTrack.endTick - cursorTick) / division));
    }
    tracks.push({ name: parsedTrack.name, notes });
  }

  return createEmptyScore({
    key: key ?? 0,
    timeSignature: timeSignature ?? [4, 4],
    tempo: tempo ?? 120,
    tracks: tracks.length > 0 ? tracks : [{ name: 'Melody', notes: [] }],
  });
}
