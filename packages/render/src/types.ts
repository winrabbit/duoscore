import type { Selection, ViewMode } from '@duoscore/core';

export interface WatermarkOptions {
  /** Watermark text. */
  text: string;
  /** Whether the watermark is visible. Defaults to `true` when text is supplied. */
  enabled?: boolean;
  /** Opacity between 0 and 1. Defaults to 0.12. */
  opacity?: number;
  /** Font size in CSS pixels. Defaults to 32. */
  fontSize?: number;
  /** Rotation in degrees. Defaults to -28. */
  angle?: number;
  /** Text colour; defaults to the renderer's soft foreground token. */
  color?: string;
}

export type WatermarkSetting = string | WatermarkOptions | null | false;

export interface ResolvedWatermark {
  text: string;
  opacity: number;
  fontSize: number;
  angle: number;
  color: string;
}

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
  /** Optional watermark text or configuration; omitted/null/false or enabled:false disables it. */
  watermark?: WatermarkSetting;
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
