import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react';
import { createEmptyScore, type LoopRange, type Score, type Selection, type ViewMode } from '@duoscore/core';
import {
  createEditor,
  type DuoScoreEditor,
  type EditorConfig,
  type EditorEvents,
  type ExternalPlayheadState,
  type ExternalSyncOptions,
  type InputMethod,
  type InputMethodSetting,
  type KnownLanguage,
  type LanguageSetting,
  type PDFExportOptions,
  type PNGExportOptions,
  type ResolvedTheme,
  type ScoreExportFormat,
  type SVGExportOptions,
  type ThemeSetting,
  type ViewSetting,
  type WatermarkOptions,
  type WatermarkSetting,
} from '@duoscore/editor';

export interface DuoScoreProps {
  score?: Score | string | unknown;
  view?: ViewSetting;
  /** Input method: 'auto' follows view; 'jianpu' uses 1–7; 'staff' uses C D E F G A B. */
  inputMethod?: InputMethodSetting;
  /** Play a short preview sound when entering/repitching notes (default true). */
  inputSound?: boolean;
  /** Apply plugin performance markings during playback (default true). */
  performExtensions?: boolean;
  /** Score zoom factor (0.5–2; 1 = 100%). */
  zoom?: number;
  lang?: LanguageSetting;
  theme?: ThemeSetting;
  readonly?: boolean;
  shadow?: boolean;
  width?: number;
  rate?: number;
  autofocus?: boolean;
  /** Keep the playing/active note visible by scrolling when playback advances. */
  followPlayback?: boolean;
  /** Show/enable score file import controls. */
  importEnabled?: boolean;
  /** Show/enable export controls and download methods. */
  exportEnabled?: boolean;
  /** Show/enable light/dark switching; false follows system color scheme. */
  themeEnabled?: boolean;
  /** Show/enable language switching; false follows browser/system language. */
  languageEnabled?: boolean;
  /** Optional watermark text/config; omit or pass null to remove it. */
  watermark?: WatermarkSetting;
  /** Independently enable/disable the configured watermark. */
  watermarkEnabled?: boolean;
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
  exportSVG(options?: SVGExportOptions): string | null;
  exportPNG(options?: PNGExportOptions): Promise<Uint8Array> | null;
  exportPDF(options?: PDFExportOptions): Promise<Uint8Array> | null;
  downloadScore(format?: ScoreExportFormat, options?: PDFExportOptions): Promise<void> | void;
  downloadSVG(options?: SVGExportOptions): void;
  downloadPNG(options?: PNGExportOptions): Promise<void> | void;
  downloadPDF(options?: PDFExportOptions): Promise<void> | void;
  setWatermark(watermark: WatermarkSetting | undefined): void;
  setWatermarkEnabled(enabled: boolean): void;
  getWatermark(): WatermarkOptions | null;
  isWatermarkEnabled(): boolean;
  setImportEnabled(enabled: boolean): void;
  isImportEnabled(): boolean;
  setExportEnabled(enabled: boolean): void;
  isExportEnabled(): boolean;
  importFile(file: File): Promise<boolean>;
  setThemeEnabled(enabled: boolean): void;
  isThemeEnabled(): boolean;
  setLanguageEnabled(enabled: boolean): void;
  isLanguageEnabled(): boolean;
  setFollowPlayback(enabled: boolean): void;
  isFollowPlayback(): boolean;
  scrollToNote(noteIndex: number, behavior?: ScrollBehavior): void;
  setExternalPlayhead(state: ExternalPlayheadState | null, options?: ExternalSyncOptions): void;
  attachAudioElement(media: HTMLMediaElement, options?: ExternalSyncOptions): () => void;
  detachAudioElement(): void;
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
  setInputMethod(setting: InputMethodSetting, options?: { persist?: boolean }): void;
  getInputMethod(): InputMethod;
  getInputMethodSetting(): InputMethodSetting;
  setInputSound(enabled: boolean, options?: { persist?: boolean }): void;
  isInputSoundEnabled(): boolean;
  setPerformExtensions(enabled: boolean): void;
  isPerformExtensionsEnabled(): boolean;
  setZoom(zoom: number, options?: { persist?: boolean }): void;
  getZoom(): number;
  getZoomPercent(): number;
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
      inputMethod: propsRef.current.inputMethod,
      inputSound: propsRef.current.inputSound,
      performExtensions: propsRef.current.performExtensions,
      zoom: propsRef.current.zoom,
      lang: propsRef.current.lang,
      theme: propsRef.current.theme,
      readonly: propsRef.current.readonly,
      shadow: propsRef.current.shadow,
      width: propsRef.current.width,
      rate: propsRef.current.rate,
      autofocus: propsRef.current.autofocus,
      followPlayback: propsRef.current.followPlayback,
      importEnabled: propsRef.current.importEnabled,
      exportEnabled: propsRef.current.exportEnabled,
      themeEnabled: propsRef.current.themeEnabled,
      languageEnabled: propsRef.current.languageEnabled,
      watermark: propsRef.current.watermark,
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
    if (editor && props.inputMethod !== undefined) editor.setInputMethod(props.inputMethod);
  }, [props.inputMethod]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.inputSound !== undefined) editor.setInputSound(props.inputSound);
  }, [props.inputSound]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.performExtensions !== undefined) editor.setPerformExtensions(props.performExtensions);
  }, [props.performExtensions]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.zoom !== undefined) editor.setZoom(props.zoom);
  }, [props.zoom]);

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

  useEffect(() => {
    const editor = editorRef.current;
    if (editor) editor.setWatermark(props.watermark);
  }, [props.watermark]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor) editor.setWatermarkEnabled(props.watermarkEnabled ?? true);
  }, [props.watermarkEnabled]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.followPlayback !== undefined) editor.setFollowPlayback(props.followPlayback);
  }, [props.followPlayback]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.importEnabled !== undefined) editor.setImportEnabled(props.importEnabled);
  }, [props.importEnabled]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.exportEnabled !== undefined) editor.setExportEnabled(props.exportEnabled);
  }, [props.exportEnabled]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.themeEnabled !== undefined) editor.setThemeEnabled(props.themeEnabled);
  }, [props.themeEnabled]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && props.languageEnabled !== undefined) editor.setLanguageEnabled(props.languageEnabled);
  }, [props.languageEnabled]);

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
      exportSVG: (options) => editorRef.current?.exportSVG(options) ?? null,
      exportPNG: (options) => editorRef.current?.exportPNG(options) ?? null,
      exportPDF: (options) => editorRef.current?.exportPDF(options) ?? null,
      downloadScore: (format, options) => editorRef.current?.downloadScore(format ?? 'json', options),
      downloadSVG: (options) => editorRef.current?.downloadSVG(options),
      downloadPNG: (options) => editorRef.current?.downloadPNG(options),
      downloadPDF: (options) => editorRef.current?.downloadPDF(options),
      setWatermark: (watermark) => editorRef.current?.setWatermark(watermark),
      setWatermarkEnabled: (enabled) => editorRef.current?.setWatermarkEnabled(enabled),
      getWatermark: () => editorRef.current?.getWatermark() ?? null,
      isWatermarkEnabled: () => editorRef.current?.isWatermarkEnabled() ?? false,
      setImportEnabled: (enabled) => editorRef.current?.setImportEnabled(enabled),
      isImportEnabled: () => editorRef.current?.isImportEnabled() ?? false,
      setExportEnabled: (enabled) => editorRef.current?.setExportEnabled(enabled),
      isExportEnabled: () => editorRef.current?.isExportEnabled() ?? false,
      importFile: (file) => editorRef.current?.importFile(file) ?? Promise.resolve(false),
      setThemeEnabled: (enabled) => editorRef.current?.setThemeEnabled(enabled),
      isThemeEnabled: () => editorRef.current?.isThemeEnabled() ?? false,
      setLanguageEnabled: (enabled) => editorRef.current?.setLanguageEnabled(enabled),
      isLanguageEnabled: () => editorRef.current?.isLanguageEnabled() ?? false,
      setFollowPlayback: (enabled) => editorRef.current?.setFollowPlayback(enabled),
      isFollowPlayback: () => editorRef.current?.isFollowPlayback() ?? false,
      scrollToNote: (noteIndex, behavior) => editorRef.current?.scrollToNote(noteIndex, behavior),
      setExternalPlayhead: (state, options) => editorRef.current?.setExternalPlayhead(state, options),
      attachAudioElement: (media, options) =>
        editorRef.current?.attachAudioElement(media, options) ?? (() => undefined),
      detachAudioElement: () => editorRef.current?.detachAudioElement(),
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
      setInputMethod: (setting, options) => editorRef.current?.setInputMethod(setting, options),
      getInputMethod: () => editorRef.current?.getInputMethod() ?? 'staff',
      getInputMethodSetting: () => editorRef.current?.getInputMethodSetting() ?? 'auto',
      setInputSound: (enabled, options) => editorRef.current?.setInputSound(enabled, options),
      isInputSoundEnabled: () => editorRef.current?.isInputSoundEnabled() ?? true,
      setPerformExtensions: (enabled) => editorRef.current?.setPerformExtensions(enabled),
      isPerformExtensionsEnabled: () => editorRef.current?.isPerformExtensionsEnabled() ?? true,
      setZoom: (zoom, options) => editorRef.current?.setZoom(zoom, options),
      getZoom: () => editorRef.current?.getZoom() ?? 1,
      getZoomPercent: () => editorRef.current?.getZoomPercent() ?? 100,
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
