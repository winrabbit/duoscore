import { REST, totalBeats, type Note, type Score } from '@duoscore/core';

export interface TimelineNote {
  index: number;
  pitch: number;
  startBeat: number;
  endBeat: number;
  durationBeats: number;
  isRest: boolean;
  tie: boolean;
}

export interface PlaybackEvent {
  /** First note index of the (possibly tied) sounding event. */
  noteIndex: number;
  /** All note indices merged into this sounding event. */
  noteIndices: number[];
  pitch: number;
  startBeat: number;
  durationBeats: number;
  endBeat: number;
  /** Optional grace note pitch (倚音) leading into this event. */
  gracePitch?: number;
  /** Grace note duration hint in quarter-note beats (defaults to 0.125). */
  graceDurationBeats?: number;
}

export interface Timeline {
  notes: TimelineNote[];
  events: PlaybackEvent[];
  totalBeats: number;
  tempo: number;
}

/** Expand a note index range so tied notes are always included as a whole. */
export function expandLoopRange(
  notes: Pick<Note, 'tie'>[],
  start: number,
  end: number,
): { start: number; end: number } {
  let s = Math.max(0, Math.min(notes.length, Math.trunc(start)));
  let e = Math.max(0, Math.min(notes.length, Math.trunc(end)));
  if (e <= s) return { start: s, end: s };
  // Include tied notes that lead into the range start.
  while (s > 0 && notes[s - 1]?.tie) s--;
  // Include tied notes at the end of the range.
  while (e < notes.length && e > 0 && notes[e - 1]?.tie) e++;
  return { start: s, end: e };
}

export function normalizeLoopRange(
  notes: Pick<Note, 'tie'>[],
  range: { start: number; end: number } | null | undefined,
): { start: number; end: number } | null {
  if (!range) return null;
  const expanded = expandLoopRange(notes, range.start, range.end);
  if (expanded.end <= expanded.start) return null;
  return expanded;
}

/** Convert a score into an absolute timeline measured in quarter-note beats. */
export function buildTimeline(score: Score, trackIndex = 0): Timeline {
  const track = score.tracks[trackIndex] ?? score.tracks[0];
  const trackNotes = track?.notes ?? [];
  const notes: TimelineNote[] = [];
  const events: PlaybackEvent[] = [];
  let beat = 0;

  for (let i = 0; i < trackNotes.length; i++) {
    const note = trackNotes[i];
    const startBeat = beat;
    const endBeat = beat + note.duration;
    notes.push({
      index: i,
      pitch: note.pitch,
      startBeat,
      endBeat,
      durationBeats: note.duration,
      isRest: note.pitch === REST,
      tie: !!note.tie,
    });
    beat = endBeat;
  }

  // Merge tied notes with the same pitch into a single sounding event.
  for (let i = 0; i < trackNotes.length; i++) {
    const note = trackNotes[i];
    const tn = notes[i];
    if (note.pitch === REST) continue;
    let durationBeats = note.duration;
    let tieFlag = note.tie;
    const noteIndices = [i];
    let j = i;
    while (tieFlag && j + 1 < trackNotes.length) {
      const nextNote = trackNotes[j + 1];
      const nextTn = notes[j + 1];
      if (!nextNote || !nextTn || nextTn.isRest || nextNote.pitch !== note.pitch) break;
      durationBeats += nextNote.duration;
      noteIndices.push(j + 1);
      tieFlag = nextNote.tie;
      j++;
    }
    const event: PlaybackEvent = {
      noteIndex: i,
      noteIndices,
      pitch: note.pitch,
      startBeat: tn.startBeat,
      durationBeats,
      endBeat: tn.startBeat + durationBeats,
    };
    if (note.grace && note.grace.pitch !== REST) {
      event.gracePitch = note.grace.pitch;
      event.graceDurationBeats = note.grace.duration ?? 0.125;
    }
    events.push(event);
    i = j;
  }

  return {
    notes,
    events,
    totalBeats: totalBeats(trackNotes),
    tempo: score.tempo,
  };
}

export function noteIndexAtTimelineBeat(timeline: Timeline, beat: number): number | null {
  if (beat < 0 || beat >= timeline.totalBeats) return null;
  const notes = timeline.notes;
  let lo = 0;
  let hi = notes.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const item = notes[mid];
    if (beat < item.startBeat) hi = mid - 1;
    else if (beat >= item.endBeat) lo = mid + 1;
    else return item.index;
  }
  return null;
}

export function beatOfTimelineNote(timeline: Timeline, index: number): number {
  const item = timeline.notes[index];
  if (item) return item.startBeat;
  if (index >= timeline.notes.length) return timeline.totalBeats;
  return 0;
}
