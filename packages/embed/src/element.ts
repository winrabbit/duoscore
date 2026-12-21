import type { LoopRange, Score, Selection, ViewMode } from '@duoscore/core';
import type { ScorePlayer } from '@duoscore/player';
import {
  DuoScoreEditor,
  normalizeInputMethodSetting,
  resolveInputMethod,
  resolveView,
  type EditorConfig,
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
  type ScoreExportOptions,
  type SVGExportOptions,
  type ThemeSetting,
  type ViewSetting,
  type WatermarkOptions,
  type WatermarkSetting,
} from '@duoscore/editor';

export type DuoScoreElementAttribute =
  | 'view'
  | 'input-method'
  | 'input-sound'
  | 'perform-extensions'
  | 'zoom'
  | 'lang'
  | 'theme'
  | 'readonly'
  | 'src'
  | 'rate'
  | 'shadow'
  | 'width'
  | 'autofocus'
  | 'watermark'
  | 'watermark-enabled'
  | 'import-enabled'
  | 'export-enabled'
  | 'theme-enabled'
  | 'language-enabled';

const ELEMENT_EVENTS = [
  'change',
  'selectionChange',
  'play',
  'pause',
  'stop',
  'end',
  'loop',
  'playStateChange',
  'loopChange',
  'viewChange',
  'themeChange',
  'languageChange',
  'cursorChange',
  'playhead',
  'rateChange',
] as const;

type ElementEvent = (typeof ELEMENT_EVENTS)[number];

/**
 * <duoscore-editor> Web Component.
 *
 * Attributes: view, input-method, input-sound, perform-extensions, zoom, lang, theme, readonly, src, rate, shadow, width, autofocus, watermark, watermark-enabled, import-enabled, export-enabled, theme-enabled, language-enabled.
 * Events (bubbling CustomEvent): change, selectionChange, play, pause, stop, end,
 * loop, playStateChange, loopChange, viewChange, themeChange, languageChange,
 * cursorChange, playhead, rateChange.
 */
export class DuoScoreElement extends HTMLElement {
  static get observedAttributes(): DuoScoreElementAttribute[] {
    return [
      'view',
      'input-method',
      'input-sound',
      'perform-extensions',
      'zoom',
      'lang',
      'theme',
      'readonly',
      'src',
      'rate',
      'shadow',
      'width',
      'autofocus',
      'watermark',
      'watermark-enabled',
      'import-enabled',
      'export-enabled',
      'theme-enabled',
      'language-enabled',
    ];
  }

  private editor: DuoScoreEditor | null = null;
  private initialScore: unknown = undefined;
  private fetchToken = 0;
  private mounted = false;
  private unsubscribers: Array<() => void> = [];
  private boundEditor: DuoScoreEditor | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;
    this.mountEditor();
  }

  disconnectedCallback(): void {
    this.mounted = false;
    this.teardownEditor();
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'src') {
      if (this.mounted && newValue) void this.fetchAndLoad(newValue);
      return;
    }
    if (!this.editor) return;
    switch (name) {
      case 'view':
        this.editor.setViewSetting((newValue || 'auto') as ViewSetting);
        break;
      case 'input-method':
        this.editor.setInputMethod((newValue || 'auto') as InputMethodSetting);
        break;
      case 'input-sound':
        this.editor.setInputSound(newValue !== 'false');
        break;
      case 'perform-extensions':
        this.editor.setPerformExtensions(newValue !== 'false');
        break;
      case 'zoom': {
        const zoom = Number(newValue);
        if (Number.isFinite(zoom) && zoom > 0) this.editor.setZoom(zoom);
        break;
      }
      case 'lang':
        this.editor.setLanguage((newValue || 'auto') as LanguageSetting);
        break;
      case 'theme':
        this.editor.setTheme((newValue || 'auto') as ThemeSetting);
        break;
      case 'readonly':
        this.editor.setReadonly(this.isReadonlyAttribute());
        break;
      case 'rate': {
        const rate = Number(newValue);
        if (Number.isFinite(rate) && rate > 0) this.editor.setRate(rate);
        break;
      }
      case 'watermark': {
        const text = (newValue ?? '').trim();
        this.editor.setWatermark(text ? { text, enabled: this.getAttribute('watermark-enabled') !== 'false' } : null);
        break;
      }
      case 'watermark-enabled':
        this.editor.setWatermarkEnabled(newValue !== 'false');
        break;
      case 'import-enabled':
        this.editor.setImportEnabled(newValue !== 'false');
        break;
      case 'export-enabled':
        this.editor.setExportEnabled(newValue !== 'false');
        break;
      case 'theme-enabled':
        this.editor.setThemeEnabled(newValue !== 'false');
        break;
      case 'language-enabled':
        this.editor.setLanguageEnabled(newValue !== 'false');
        break;
      default:
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Public JS API
  // ---------------------------------------------------------------------------

  loadScore(score: Score | string | unknown): void {
    const parsed = typeof score === 'string' ? score : score;
    if (!this.editor) {
      this.initialScore = parsed;
      return;
    }
    this.editor.loadScore(parsed);
  }

  getScore(): Score | null {
    return this.editor?.getScore() ?? null;
  }

  setTitle(title: string): void {
    this.editor?.setTitle(title);
  }

  setComposer(composer: string): void {
    this.editor?.setComposer(composer);
  }

  setWatermark(watermark: WatermarkSetting | undefined): void {
    this.editor?.setWatermark(watermark);
  }

  setWatermarkEnabled(enabled: boolean): void {
    this.editor?.setWatermarkEnabled(enabled);
  }

  getWatermark(): WatermarkOptions | null {
    return this.editor?.getWatermark() ?? null;
  }

  isWatermarkEnabled(): boolean {
    return this.editor?.isWatermarkEnabled() ?? false;
  }

  setImportEnabled(enabled: boolean): void {
    this.editor?.setImportEnabled(enabled);
  }

  isImportEnabled(): boolean {
    return this.editor?.isImportEnabled() ?? false;
  }

  setExportEnabled(enabled: boolean): void {
    this.editor?.setExportEnabled(enabled);
  }

  isExportEnabled(): boolean {
    return this.editor?.isExportEnabled() ?? false;
  }

  importFile(file: File): Promise<boolean> {
    return this.editor?.importFile(file) ?? Promise.resolve(false);
  }

  setThemeEnabled(enabled: boolean): void {
    this.editor?.setThemeEnabled(enabled);
  }

  isThemeEnabled(): boolean {
    return this.editor?.isThemeEnabled() ?? false;
  }

  setLanguageEnabled(enabled: boolean): void {
    this.editor?.setLanguageEnabled(enabled);
  }

  isLanguageEnabled(): boolean {
    return this.editor?.isLanguageEnabled() ?? false;
  }

  exportScore(format?: 'json'): string | null;
  exportScore(format: 'musicxml'): string | null;
  exportScore(format: 'midi'): Uint8Array | null;
  exportScore(format: 'svg', options?: SVGExportOptions): string | null;
  exportScore(format: 'pdf', options?: PDFExportOptions): Promise<Uint8Array> | null;
  exportScore(format: 'png', options?: PNGExportOptions): Promise<Uint8Array> | null;
  exportScore(
    format: ScoreExportFormat,
    options?: ScoreExportOptions,
  ): string | Uint8Array | Promise<Uint8Array> | null;
  exportScore(
    format: ScoreExportFormat = 'json',
    options: ScoreExportOptions = {},
  ): string | Uint8Array | Promise<Uint8Array> | null {
    if (!this.editor) return null;
    if (format === 'pdf') return this.editor.exportPDF(options as PDFExportOptions);
    if (format === 'png') return this.editor.exportPNG(options as PNGExportOptions);
    if (format === 'svg') return this.editor.exportSVG(options as SVGExportOptions);
    if (format === 'musicxml') return this.editor.exportScore('musicxml');
    if (format === 'midi') return this.editor.exportScore('midi');
    return this.editor.exportScore('json');
  }

  exportJSON(): string | null {
    return this.editor?.exportJSON() ?? null;
  }

  exportMusicXML(): string | null {
    return this.editor?.exportMusicXML() ?? null;
  }

  exportMIDI(): Uint8Array | null {
    return this.editor?.exportMIDI() ?? null;
  }

  exportSVG(options: SVGExportOptions = {}): string | null {
    return this.editor?.exportSVG(options) ?? null;
  }

  exportPNG(options: PNGExportOptions = {}): Promise<Uint8Array> | null {
    return this.editor?.exportPNG(options) ?? null;
  }

  exportPDF(options: PDFExportOptions = {}): Promise<Uint8Array> | null {
    return this.editor?.exportPDF(options) ?? null;
  }

  downloadScore(format: ScoreExportFormat = 'json', options: ScoreExportOptions = {}): Promise<void> | void {
    return this.editor?.downloadScore(format, options);
  }

  downloadSVG(options: SVGExportOptions = {}): Promise<void> | void {
    return this.editor?.downloadSVG(options);
  }

  downloadPNG(options: PNGExportOptions = {}): Promise<void> | void {
    return this.editor?.downloadPNG(options);
  }

  downloadPDF(options: PDFExportOptions = {}): Promise<void> | void {
    return this.editor?.downloadPDF(options);
  }

  play(fromNoteIndex?: number): void {
    this.editor?.play(fromNoteIndex);
  }

  pause(): void {
    this.editor?.pause();
  }

  stop(): void {
    this.editor?.stop();
  }

  togglePlay(): void {
    this.editor?.togglePlay();
  }

  setLoopRange(start: number, end: number): void {
    this.editor?.setLoopRange(start, end);
  }

  clearLoop(): void {
    this.editor?.clearLoop();
  }

  getLoop(): LoopRange | null {
    return this.editor?.getLoop() ?? null;
  }

  setSelection(selection: Selection | null): void {
    this.editor?.setSelection(selection);
  }

  getSelection(): Selection | null {
    return this.editor?.getSelection() ?? null;
  }

  clearSelection(): void {
    this.editor?.clearSelection();
  }

  setView(view: ViewMode): void {
    this.editor?.setView(view);
  }

  getView(): ViewMode {
    return this.editor?.getView() ?? resolveView(this.getAttribute('view') || 'auto');
  }

  setInputMethod(setting: InputMethodSetting, options?: { persist?: boolean }): void {
    this.editor?.setInputMethod(setting, options);
  }

  getInputMethodSetting(): InputMethodSetting {
    return this.editor?.getInputMethodSetting() ?? normalizeInputMethodSetting(this.getAttribute('input-method'));
  }

  getInputMethod(): InputMethod {
    if (this.editor) return this.editor.getInputMethod();
    return resolveInputMethod(normalizeInputMethodSetting(this.getAttribute('input-method')), this.getView());
  }

  setInputSound(enabled: boolean, options?: { persist?: boolean }): void {
    this.editor?.setInputSound(enabled, options);
  }

  isInputSoundEnabled(): boolean {
    return this.editor?.isInputSoundEnabled() ?? this.getAttribute('input-sound') !== 'false';
  }

  setPerformExtensions(enabled: boolean): void {
    this.editor?.setPerformExtensions(enabled);
  }

  isPerformExtensionsEnabled(): boolean {
    return this.editor?.isPerformExtensionsEnabled() ?? this.getAttribute('perform-extensions') !== 'false';
  }

  setZoom(zoom: number, options?: { persist?: boolean }): void {
    this.editor?.setZoom(zoom, options);
  }

  getZoom(): number {
    if (this.editor) return this.editor.getZoom();
    const attr = Number(this.getAttribute('zoom'));
    return Number.isFinite(attr) && attr > 0 ? attr : 1;
  }

  getZoomPercent(): number {
    return this.editor?.getZoomPercent() ?? Math.round(this.getZoom() * 100);
  }

  setLang(lang: LanguageSetting): void {
    this.editor?.setLanguage(lang);
  }

  setLanguage(lang: LanguageSetting): void {
    this.editor?.setLanguage(lang);
  }

  setTheme(theme: ThemeSetting): void {
    this.editor?.setTheme(theme);
  }

  setReadonly(readonly: boolean): void {
    this.editor?.setReadonly(readonly);
  }

  setRate(rate: number): void {
    this.editor?.setRate(rate);
  }

  undo(): void {
    this.editor?.undo();
  }

  redo(): void {
    this.editor?.redo();
  }

  getPlayer(): ScorePlayer | null {
    return this.editor?.getPlayer() ?? null;
  }

  setFollowPlayback(enabled: boolean): void {
    this.editor?.setFollowPlayback(enabled);
  }

  isFollowPlayback(): boolean {
    return this.editor?.isFollowPlayback() ?? false;
  }

  scrollToNote(noteIndex: number, behavior: ScrollBehavior = 'smooth'): void {
    this.editor?.scrollToNote(noteIndex, behavior);
  }

  setExternalPlayhead(state: ExternalPlayheadState | null, options: ExternalSyncOptions = {}): void {
    this.editor?.setExternalPlayhead(state, options);
  }

  attachAudioElement(media: HTMLMediaElement, options: ExternalSyncOptions = {}): () => void {
    return this.editor?.attachAudioElement(media, options) ?? (() => undefined);
  }

  detachAudioElement(): void {
    this.editor?.detachAudioElement();
  }

  getEditor(): DuoScoreEditor | null {
    return this.editor;
  }

  async reload(): Promise<void> {
    const src = this.getAttribute('src');
    if (src) await this.fetchAndLoad(src);
  }

  // ---------------------------------------------------------------------------
  // Internal
  // ---------------------------------------------------------------------------

  private isReadonlyAttribute(): boolean {
    if (!this.hasAttribute('readonly')) return false;
    const value = this.getAttribute('readonly');
    return value !== 'false';
  }

  private mountEditor(): void {
    const useShadow = this.getAttribute('shadow') !== 'false';
    const rateAttr = Number(this.getAttribute('rate'));
    const widthAttr = Number(this.getAttribute('width'));
    const watermarkText = (this.getAttribute('watermark') ?? '').trim();
    const config: EditorConfig = {
      container: this,
      shadow: useShadow,
      view: (this.getAttribute('view') || 'auto') as ViewSetting,
      inputMethod: this.hasAttribute('input-method')
        ? (this.getAttribute('input-method') as InputMethodSetting)
        : undefined,
      inputSound: this.hasAttribute('input-sound') ? this.getAttribute('input-sound') !== 'false' : undefined,
      performExtensions: this.hasAttribute('perform-extensions')
        ? this.getAttribute('perform-extensions') !== 'false'
        : undefined,
      zoom:
        this.hasAttribute('zoom') && Number.isFinite(Number(this.getAttribute('zoom')))
          ? Number(this.getAttribute('zoom'))
          : undefined,
      lang: (this.getAttribute('lang') || 'auto') as LanguageSetting,
      theme: (this.getAttribute('theme') || 'auto') as ThemeSetting,
      readonly: this.isReadonlyAttribute(),
      rate: Number.isFinite(rateAttr) && rateAttr > 0 ? rateAttr : undefined,
      width: Number.isFinite(widthAttr) && widthAttr > 0 ? widthAttr : undefined,
      autofocus: this.hasAttribute('autofocus'),
      importEnabled: this.getAttribute('import-enabled') !== 'false',
      exportEnabled: this.getAttribute('export-enabled') !== 'false',
      themeEnabled: this.getAttribute('theme-enabled') !== 'false',
      languageEnabled: this.getAttribute('language-enabled') !== 'false',
      watermark: watermarkText
        ? { text: watermarkText, enabled: this.getAttribute('watermark-enabled') !== 'false' }
        : undefined,
    };
    if (this.initialScore !== undefined) config.score = this.initialScore;

    const editor = new DuoScoreEditor(config);
    this.editor = editor;
    this.boundEditor = editor;
    for (const eventName of ELEMENT_EVENTS) {
      const unsubscribe = editor.on(eventName, ((...args: unknown[]) => {
        const detail = this.buildEventDetail(eventName, args);
        this.dispatchEvent(new CustomEvent(eventName, { detail, bubbles: true, composed: true }));
      }) as never);
      this.unsubscribers.push(unsubscribe);
    }

    const src = this.getAttribute('src');
    if (src) void this.fetchAndLoad(src);
  }

  private teardownEditor(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    if (this.editor) {
      if (this.boundEditor === this.editor) this.boundEditor = null;
      try {
        this.initialScore = this.editor.getScore();
      } catch {
        /* ignore */
      }
      this.editor.destroy();
      this.editor = null;
    }
  }

  private buildEventDetail(eventName: ElementEvent, args: unknown[]): Record<string, unknown> {
    switch (eventName) {
      case 'change':
        return { score: args[0] };
      case 'selectionChange':
        return { selection: args[0] };
      case 'playStateChange':
        return { playing: args[0] };
      case 'loopChange':
        return { loop: args[0] };
      case 'loop':
        return { iteration: args[0] };
      case 'viewChange':
        return { view: args[0] };
      case 'themeChange':
        return { theme: args[0] };
      case 'languageChange':
        return { lang: args[0] };
      case 'cursorChange':
        return { cursor: args[0] };
      case 'playhead':
        return { noteIndex: args[0] };
      case 'rateChange':
        return { rate: args[0] };
      default:
        return {};
    }
  }

  private async fetchAndLoad(url: string): Promise<void> {
    const token = ++this.fetchToken;
    try {
      const fetchFn = this.ownerDocument.defaultView?.fetch?.bind(this.ownerDocument.defaultView) ?? globalThis.fetch;
      if (!fetchFn) throw new Error('fetch is not available');
      const response = await fetchFn(url);
      if (!response.ok) throw new Error(`Failed to load score: HTTP ${response.status}`);
      const data: unknown = await response.json();
      if (token !== this.fetchToken) return;
      this.loadScore(data);
      this.dispatchEvent(
        new CustomEvent('load', { detail: { score: this.getScore() }, bubbles: true, composed: true }),
      );
    } catch (error) {
      if (token !== this.fetchToken) return;
      this.setAttribute('data-error', error instanceof Error ? error.message : String(error));
      this.dispatchEvent(new CustomEvent('loaderror', { detail: { error }, bubbles: true, composed: true }));
    }
  }
}

export function defineDuoscoreElement(tagName = 'duoscore-editor'): void {
  if (typeof customElements === 'undefined') return;
  if (customElements.get(tagName)) return;
  customElements.define(tagName, DuoScoreElement);
}

export type { InputMethod, InputMethodSetting, KnownLanguage, ResolvedTheme, ScoreExportFormat, ViewSetting };
export type { EditorConfig };
