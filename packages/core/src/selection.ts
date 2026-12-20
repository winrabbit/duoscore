import type { Selection } from './model';

export interface LoopRange {
  /** Inclusive start note index. */
  start: number;
  /** Exclusive end note index. */
  end: number;
}

export function selectionIndices(selection: Selection): number[] {
  if (selection.indices && selection.indices.length > 0) {
    return Array.from(new Set(selection.indices.map((i) => Math.trunc(i)))).sort((a, b) => a - b);
  }
  const result: number[] = [];
  for (let i = selection.start; i < selection.end; i++) result.push(i);
  return result;
}

export function isContiguousSelection(selection: Selection | null): boolean {
  return !!selection && !selection.indices;
}

/** Build a normalized selection from arbitrary note indices (non-contiguous indices are stored in `indices`). */
export function makeIndicesSelection(trackIndex: number, indices: number[], trackLength: number): Selection | null {
  const unique = Array.from(
    new Set(indices.map((index) => Math.trunc(index)).filter((index) => index >= 0 && index < trackLength)),
  ).sort((a, b) => a - b);
  if (unique.length === 0) return null;
  const contiguous = unique.every((value, position) => position === 0 || value === unique[position - 1] + 1);
  const start = unique[0];
  const end = unique[unique.length - 1] + 1;
  if (contiguous) return { trackIndex, start, end };
  return { trackIndex, start, end, indices: unique };
}

export function clampSelection(selection: Selection, trackLength: number): Selection | null {
  const trackIndex = Math.max(0, Math.trunc(selection.trackIndex));
  if (selection.indices && selection.indices.length > 0) {
    return makeIndicesSelection(trackIndex, selection.indices, trackLength);
  }
  const start = Math.max(0, Math.min(trackLength, Math.trunc(selection.start)));
  const end = Math.max(0, Math.min(trackLength, Math.trunc(selection.end)));
  if (end <= start) return null;
  return { trackIndex, start, end };
}

export function makeSelection(trackIndex: number, a: number, b: number): Selection | null {
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  if (end <= start) return null;
  return { trackIndex, start, end };
}

export function selectionToLoopRange(selection: Selection | null): LoopRange | null {
  if (!selection) return null;
  return { start: selection.start, end: selection.end };
}

export function loopRangeToSelection(trackIndex: number, range: LoopRange | null): Selection | null {
  if (!range) return null;
  if (range.end <= range.start) return null;
  return { trackIndex, start: range.start, end: range.end };
}

export function selectionLength(selection: Selection | null): number {
  return selection ? selectionIndices(selection).length : 0;
}

export function selectionContains(selection: Selection | null, index: number): boolean {
  if (!selection) return false;
  if (selection.indices && selection.indices.length > 0) return selection.indices.includes(index);
  return index >= selection.start && index < selection.end;
}
