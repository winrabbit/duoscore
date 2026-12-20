import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react';
import { createEmptyScore, type LoopRange, type Score, type Selection, type ViewMode } from '@duoscore/core';
import {
  createEditor,
  type DuoScoreEditor,
  type EditorConfig,
  type EditorEvents,
  type KnownLanguage,
  type LanguageSetting,
  type PDFExportOptions,
  type ResolvedTheme,
  type ScoreExportFormat,
  type ThemeSetting,
  type ViewSetting,
} from '@duoscore/editor';

export interface DuoScoreProps {
  score?: Score | string | unknown;
  view?: ViewSetting;
  lang?: LanguageSetting;
  theme?: ThemeSetting;
  readonly?: boolean;
  shadow?: boolean;
  width?: number;
  rate?: number;
  autofocus?: boolean;
  className?: string;
  style?: CSSProperties;
  catalogs?: EditorConfig['catalogs'];
  onChange?: EditorEvents['change'];
  onSelectionChange?: EditorEvents['selectionChange'];
  onPlayStateChange?: EditorEvents['playStateChange'];
  onThemeChange?: EditorEvents['themeChange'];
  onLanguageChange?: EditorEvents['languageChange'];
  onPlay?: EditorEvents['play'];
  onPause?: EditorEvents['pause'];
  onStop?: EditorEvents['stop'];
  onEnd?: EditorEvents['end'];
  onEditorReady?: (editor: DuoScoreEditor) => void;
}

export interface DuoScoreHandle {
  editor: DuoScoreEditor | null;
  getScore(): Score | null;
  setTitle(title: string): void;
  setComposer(composer: string): void;
  exportScore(format?: ScoreExportFormat): string | Uint8Array | Promise<Uint8Array> | null;
  exportPDF(options?: PDFExportOptions): Promise<Uint8Array> | null;
  downloadScore(format?: ScoreExportFormat, options?: PDFExportOptions): Promise<void> | void;
  downloadPDF(options?: PDFExportOptions): Promise<void> | void;
  loadScore(score: Score | string | unknown): void;
  play(fromNoteIndex?: number): void;
  pause(): void;
  stop(): void;
  setLoopRange(start: number, end: number): void;
  clearLoop(): void;
  getLoop(): LoopRange | null;
  getSelection(): Selection | null;
  setSelection(selection: Selection | null): void;
  clearSelection(): void;
  setView(view: ViewMode): void;
  setLanguage(lang: LanguageSetting): void;
  setTheme(theme: ThemeSetting): void;
  setReadonly(readonly: boolean): void;
  undo(): void;
  redo(): void;
  getLanguage(): KnownLanguage;
  getTheme(): ResolvedTheme;
}

/**
 * React wrapper around the framework-agnostic DuoScoreEditor.
 * The editor is created once and configuration props are synced in place.
 */
export const DuoScore = forwardRef<DuoScoreHandle, DuoScoreProps>(function DuoScore(props, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<DuoScoreEditor | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const lastEmittedScore = useRef<unknown>(undefined);

  useEffect(() => {
    if (!containerRef.current) return;
    const editor = createEditor({
      container: containerRef.current,
      score: propsRef.current.score,
      view: propsRef.current.view,
      lang: propsRef.current.lang,
      theme: propsRef.current.theme,
      readonly: propsRef.current.readonly,
      shadow: propsRef.current.shadow,
      width: propsRef.current.width,
      rate: propsRef.current.rate,
      autofocus: propsRef.current.autofocus,
      catalogs: propsRef.current.catalogs,
      onChange: (score) => {
        lastEmittedScore.current = score;
        propsRef.current.onChange?.(score);
      },
      onSelectionChange: (selection) => propsRef.current.onSelectionChange?.(selection),
      onPlayStateChange: (playing) => propsRef.current.onPlayStateChange?.(playing),
      onThemeChange: (theme) => propsRef.current.onThemeChange?.(theme),
      onLanguageChange: (lang) => propsRef.current.onLanguageChange?.(lang),
    });
    editor.on('play', () => propsRef.current.onPlay?.());
    editor.on('pause', () => propsRef.current.onPause?.());
    editor.on('stop', () => propsRef.current.onStop?.());
    editor.on('end', () => propsRef.current.onEnd?.());
    editorRef.current = editor;
    propsRef.current.onEditorReady?.(editor);
    return () => {
      editor.destroy();
      editorRef.current = null;
    };
    // The editor instance is created once; props are synchronized by the effects below.
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (props.score === lastEmittedScore.current) return;
    if (props.score === undefined) return;
    editor.loadScore(props.score);
  }, [props.score]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.view) editor.setViewSetting(props.view);
  }, [props.view]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.lang) editor.setLanguage(props.lang);
  }, [props.lang]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.theme) editor.setTheme(props.theme);
  }, [props.theme]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.readonly !== undefined) editor.setReadonly(props.readonly);
  }, [props.readonly]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.rate !== undefined) editor.setRate(props.rate);
  }, [props.rate]);

  useImperativeHandle(
    ref,
    () => ({
      get editor() {
        return editorRef.current;
      },
      getScore: () => editorRef.current?.getScore() ?? null,
      setTitle: (title) => editorRef.current?.setTitle(title),
      setComposer: (composer) => editorRef.current?.setComposer(composer),
      exportScore: (format) => editorRef.current?.exportScore(format ?? 'json') ?? null,
      exportPDF: (options) => editorRef.current?.exportPDF(options) ?? null,
      downloadScore: (format, options) => editorRef.current?.downloadScore(format ?? 'json', options),
      downloadPDF: (options) => editorRef.current?.downloadPDF(options),
      loadScore: (score) => editorRef.current?.loadScore(score),
      play: (fromNoteIndex) => editorRef.current?.play(fromNoteIndex),
      pause: () => editorRef.current?.pause(),
      stop: () => editorRef.current?.stop(),
      setLoopRange: (start, end) => editorRef.current?.setLoopRange(start, end),
      clearLoop: () => editorRef.current?.clearLoop(),
      getLoop: () => editorRef.current?.getLoop() ?? null,
      getSelection: () => editorRef.current?.getSelection() ?? null,
      setSelection: (selection) => editorRef.current?.setSelection(selection),
      clearSelection: () => editorRef.current?.clearSelection(),
      setView: (view) => editorRef.current?.setView(view),
      setLanguage: (lang) => editorRef.current?.setLanguage(lang),
      setTheme: (theme) => editorRef.current?.setTheme(theme),
      setReadonly: (readonly) => editorRef.current?.setReadonly(readonly),
      undo: () => editorRef.current?.undo(),
      redo: () => editorRef.current?.redo(),
      getLanguage: () => editorRef.current?.getLanguage() ?? 'en',
      getTheme: () => editorRef.current?.getTheme() ?? 'light',
    }),
    [],
  );

  return <div ref={containerRef} className={props.className} style={props.style} />;
});

export default DuoScore;
export { createEmptyScore };
export type { DuoScoreEditor };
