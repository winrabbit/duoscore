import {
  cloneNote,
  normalizeGraceNote,
  normalizeKey,
  normalizeTempo,
  normalizeTimeSignature,
  type GraceNote,
  type Note,
  type Score,
} from './model';
import { transposeScoreInPlace, type TransposeOptions } from './pitch';

/** A reversible edit. Commands mutate the provided Score so history can replay them. */
export interface Command {
  label: string;
  /** Optional coalescing key, used to merge rapid edits like lyric typing. */
  coalesceKey?: string;
  do(score: Score): void;
  undo(score: Score): void;
  mergeWith?(next: Command): boolean;
}

function trackOf(score: Score, trackIndex: number) {
  while (score.tracks.length <= trackIndex) {
    score.tracks.push({ name: `Track ${score.tracks.length + 1}`, notes: [] });
  }
  return score.tracks[trackIndex];
}

export class InsertNoteCommand implements Command {
  readonly label: string;
  private note: Note;
  constructor(
    public readonly trackIndex: number,
    public readonly index: number,
    note: Note,
    label = 'Insert note',
  ) {
    this.note = cloneNote(note);
    this.label = label;
  }
  do(score: Score): void {
    const track = trackOf(score, this.trackIndex);
    track.notes.splice(this.index, 0, cloneNote(this.note));
  }
  undo(score: Score): void {
    const track = score.tracks[this.trackIndex];
    if (!track) return;
    track.notes.splice(this.index, 1);
  }
}

export class InsertNotesCommand implements Command {
  constructor(
    public readonly trackIndex: number,
    public readonly index: number,
    private readonly notes: Note[],
    public readonly label = 'Paste notes',
  ) {}
  do(score: Score): void {
    const track = trackOf(score, this.trackIndex);
    track.notes.splice(this.index, 0, ...this.notes.map(cloneNote));
  }
  undo(score: Score): void {
    const track = score.tracks[this.trackIndex];
    if (!track) return;
    track.notes.splice(this.index, this.notes.length);
  }
}

export class RemoveNoteCommand implements Command {
  readonly label: string;
  private removed: Note | null = null;
  constructor(
    public readonly trackIndex: number,
    public readonly index: number,
    label = 'Delete note',
  ) {
    this.label = label;
  }
  do(score: Score): void {
    const track = score.tracks[this.trackIndex];
    if (!track || this.index < 0 || this.index >= track.notes.length) return;
    const [note] = track.notes.splice(this.index, 1);
    this.removed = cloneNote(note);
  }
  undo(score: Score): void {
    if (!this.removed) return;
    const track = trackOf(score, this.trackIndex);
    track.notes.splice(this.index, 0, cloneNote(this.removed));
  }
}

export class RemoveRangeCommand implements Command {
  readonly label: string;
  private removed: Note[] = [];
  constructor(
    public readonly trackIndex: number,
    public readonly start: number,
    public readonly end: number,
    label = 'Delete selection',
  ) {
    this.label = label;
  }
  do(score: Score): void {
    const track = score.tracks[this.trackIndex];
    if (!track) return;
    this.removed = track.notes.slice(this.start, this.end).map(cloneNote);
    track.notes.splice(this.start, this.end - this.start);
  }
  undo(score: Score): void {
    const track = trackOf(score, this.trackIndex);
    track.notes.splice(this.start, 0, ...this.removed.map(cloneNote));
  }
}

/** Remove an arbitrary set of note indices as a single undoable edit (multi-selection delete). */
export class RemoveIndicesCommand implements Command {
  readonly label: string;
  private readonly sorted: number[];
  private removed: Array<{ index: number; note: Note }> = [];

  constructor(
    public readonly trackIndex: number,
    indices: number[],
    label = 'Delete notes',
  ) {
    this.sorted = Array.from(new Set(indices.map((i) => Math.trunc(i))))
      .filter((i) => i >= 0)
      .sort((a, b) => a - b);
    this.label = label;
  }

  do(score: Score): void {
    const track = score.tracks[this.trackIndex];
    if (!track) return;
    const removed: Array<{ index: number; note: Note }> = [];
    const valid = this.sorted.filter((index) => index < track.notes.length);
    for (let i = valid.length - 1; i >= 0; i--) {
      const index = valid[i];
      const [note] = track.notes.splice(index, 1);
      removed.unshift({ index, note: cloneNote(note) });
    }
    this.removed = removed;
  }

  undo(score: Score): void {
    const track = trackOf(score, this.trackIndex);
    for (const entry of this.removed) {
      track.notes.splice(entry.index, 0, cloneNote(entry.note));
    }
  }
}

export class UpdateNoteCommand implements Command {
  readonly label: string;
  readonly coalesceKey?: string;
  private before: Note;
  private after: Note;
  constructor(
    public readonly trackIndex: number,
    public readonly index: number,
    before: Note,
    after: Note,
    label = 'Edit note',
    coalesceKey?: string,
  ) {
    this.label = label;
    this.before = cloneNote(before);
    this.after = cloneNote(after);
    if (coalesceKey) this.coalesceKey = coalesceKey;
  }
  do(score: Score): void {
    const track = score.tracks[this.trackIndex];
    if (!track || !track.notes[this.index]) return;
    track.notes[this.index] = cloneNote(this.after);
  }
  undo(score: Score): void {
    const track = score.tracks[this.trackIndex];
    if (!track || !track.notes[this.index]) return;
    track.notes[this.index] = cloneNote(this.before);
  }
  mergeWith(next: Command): boolean {
    if (
      next instanceof UpdateNoteCommand &&
      this.coalesceKey !== undefined &&
      next.coalesceKey === this.coalesceKey &&
      this.trackIndex === next.trackIndex &&
      this.index === next.index
    ) {
      this.after = cloneNote(next.after);
      return true;
    }
    return false;
  }
}

export class SetGraceCommand implements Command {
  readonly label: string;
  private before: GraceNote | undefined;
  private readonly after: GraceNote | undefined;
  private captured = false;

  constructor(
    public readonly trackIndex: number,
    public readonly index: number,
    grace: GraceNote | null | undefined,
    label?: string,
  ) {
    this.after = grace ? normalizeGraceNote(grace) : undefined;
    this.label = label ?? (this.after ? 'Set grace note' : 'Remove grace note');
  }

  do(score: Score): void {
    const note = score.tracks[this.trackIndex]?.notes[this.index];
    if (!note) return;
    if (!this.captured) {
      this.before = note.grace ? { ...note.grace } : undefined;
      this.captured = true;
    }
    if (this.after) note.grace = { ...this.after };
    else delete note.grace;
  }

  undo(score: Score): void {
    const note = score.tracks[this.trackIndex]?.notes[this.index];
    if (!note) return;
    if (this.before) note.grace = { ...this.before };
    else delete note.grace;
  }
}

export class SetKeyCommand implements Command {
  readonly label = 'Set key';
  private before: number | null = null;
  private readonly after: number;
  constructor(key: number) {
    this.after = normalizeKey(key);
  }
  do(score: Score): void {
    if (this.before === null) this.before = score.key;
    score.key = this.after;
  }
  undo(score: Score): void {
    if (this.before !== null) score.key = this.before;
  }
}

export class SetTimeSignatureCommand implements Command {
  readonly label = 'Set time signature';
  private before: [number, number] | null = null;
  private readonly after: [number, number];
  constructor(timeSignature: [number, number]) {
    this.after = normalizeTimeSignature(timeSignature);
  }
  do(score: Score): void {
    if (!this.before) this.before = [...score.timeSignature] as [number, number];
    score.timeSignature = [...this.after] as [number, number];
  }
  undo(score: Score): void {
    if (this.before) score.timeSignature = [...this.before] as [number, number];
  }
}

export class SetTempoCommand implements Command {
  readonly label = 'Set tempo';
  private before: number | null = null;
  private readonly after: number;
  constructor(tempo: number) {
    this.after = normalizeTempo(tempo);
  }
  do(score: Score): void {
    if (this.before === null) this.before = score.tempo;
    score.tempo = this.after;
  }
  undo(score: Score): void {
    if (this.before !== null) score.tempo = this.before;
  }
}

export type ScoreMetaField = 'title' | 'composer';

function normalizeMetaValue(value: string): string | undefined {
  return value.trim().length > 0 ? value : undefined;
}

/** Edit document-level metadata (song title / composer) with undo support and optional coalescing. */
export class UpdateMetaCommand implements Command {
  readonly label: string;
  readonly coalesceKey?: string;
  private before: string | undefined;
  private after: string | undefined;
  private captured = false;

  constructor(
    public readonly field: ScoreMetaField,
    value: string,
    label?: string,
    coalesceKey?: string,
  ) {
    this.label = label ?? (field === 'title' ? 'Set title' : 'Set composer');
    this.after = normalizeMetaValue(value);
    if (coalesceKey) this.coalesceKey = coalesceKey;
  }

  do(score: Score): void {
    if (!this.captured) {
      this.before = score[this.field];
      this.captured = true;
    }
    if (this.after !== undefined) score[this.field] = this.after;
    else delete score[this.field];
  }

  undo(score: Score): void {
    if (this.before !== undefined) score[this.field] = this.before;
    else delete score[this.field];
  }

  mergeWith(next: Command): boolean {
    if (
      next instanceof UpdateMetaCommand &&
      this.field === next.field &&
      this.coalesceKey !== undefined &&
      this.coalesceKey === next.coalesceKey
    ) {
      this.after = next.after;
      return true;
    }
    return false;
  }
}

export class SetTitleCommand extends UpdateMetaCommand {
  constructor(title: string) {
    super('title', title, 'Set title');
  }
}

export class SetComposerCommand extends UpdateMetaCommand {
  constructor(composer: string) {
    super('composer', composer, 'Set composer');
  }
}

export class TransposeCommand implements Command {
  readonly label: string;
  private beforeKey: number | null = null;
  private beforePitches: number[][] | null = null;
  private readonly options: Required<TransposeOptions>;
  constructor(options: TransposeOptions) {
    this.options = { semitones: options.semitones ?? 0, octaves: options.octaves ?? 0 };
    this.label = this.options.semitones ? 'Transpose' : 'Change octave';
  }
  do(score: Score): void {
    if (this.beforeKey === null) {
      this.beforeKey = score.key;
      this.beforePitches = score.tracks.map((t) => t.notes.map((n) => n.pitch));
    }
    transposeScoreInPlace(score, this.options);
  }
  undo(score: Score): void {
    if (this.beforeKey === null || !this.beforePitches) return;
    score.key = this.beforeKey;
    score.tracks.forEach((track, t) => {
      const pitches = this.beforePitches![t] ?? [];
      track.notes.forEach((note, i) => {
        if (pitches[i] !== undefined) note.pitch = pitches[i];
      });
    });
  }
}

export class SetKeyTransposeCommand implements Command {
  readonly label = 'Set key';
  private beforeKey: number | null = null;
  private beforePitches: number[][] | null = null;
  private readonly targetKey: number;
  constructor(targetKey: number) {
    this.targetKey = normalizeKey(targetKey);
  }
  do(score: Score): void {
    if (this.beforeKey === null) {
      this.beforeKey = score.key;
      this.beforePitches = score.tracks.map((t) => t.notes.map((n) => n.pitch));
    }
    const delta = this.targetKey - normalizeKey(score.key);
    transposeScoreInPlace(score, { semitones: delta });
    score.key = this.targetKey;
  }
  undo(score: Score): void {
    if (this.beforeKey === null || !this.beforePitches) return;
    score.key = this.beforeKey;
    score.tracks.forEach((track, t) => {
      const pitches = this.beforePitches![t] ?? [];
      track.notes.forEach((note, i) => {
        if (pitches[i] !== undefined) note.pitch = pitches[i];
      });
    });
  }
}
