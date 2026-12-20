import type { Selection, ViewMode } from '@duoscore/core';

export interface RenderOptions {
  view?: ViewMode;
  /** Layout width in CSS pixels. Defaults to 900. */
  width?: number;
  showLyrics?: boolean;
  showTitle?: boolean;
  /** Insertion cursor position (0..notes.length). */
  cursor?: number | null;
  /** Currently active/selected note index. */
  activeNote?: number | null;
  selection?: Selection | null;
  /** Note currently being played. */
  playingIndex?: number | null;
  /** Optional extra class on the root SVG. */
  className?: string;
  /** Horizontal padding. Defaults to 28. */
  padding?: number;
  /** Hide the key / time / tempo header. */
  hideHeader?: boolean;
}

export interface RenderedScore {
  svg: string;
  width: number;
  height: number;
  view: ViewMode;
}

export interface NoteBox {
  index: number;
  x: number;
  y: number;
  measureIndex: number;
  systemIndex: number;
}

export interface RenderLayout {
  result: RenderedScore;
  notes: NoteBox[];
}
