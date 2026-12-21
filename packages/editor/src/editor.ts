import {
  DURATION_CHOICES,
  History,
  InsertNoteCommand,
  InsertNotesCommand,
  KEY_CHOICES,
  REST,
  RemoveIndicesCommand,
  RemoveNoteCommand,
  RemoveRangeCommand,
  SetGraceCommand,
  SetKeyTransposeCommand,
  SetTempoCommand,
  SetTimeSignatureCommand,
  TransposeCommand,
  UpdateMetaCommand,
  UpdateNoteCommand,
  clampSelection,
  cloneNote,
  cloneScore,
  createEmptyScore,
  createNote,
  createRest,
  degreeFromPitch,
  isDottedDuration,
  isValidExtensionNamespace,
  keyName,
  makeIndicesSelection,
  makeSelection,
  measureCapacity,
  normalizeDuration,
  normalizeKey,
  normalizePitch,
  normalizeTempo,
  pitchFromDegree,
  scoreFromJSON,
  scoreToJSON,
  selectionIndices,
  splitMeasures,
  toggleDot,
  type Command,
  type Note,
  type Score,
  type Selection,
  type ViewMode,
} from '@duoscore/core';
import {
  exportMIDI as scoreToMIDI,
  exportMusicXML as scoreToMusicXML,
  exportPDF as scoreToPDF,
  exportPNG as scoreToPNG,
  exportSVG as scoreToSVG,
  importMIDI,
  importMusicXML,
  type PDFExportOptions,
  type PNGExportOptions,
  type SVGExportOptions,
} from '@duoscore/io';
import {
  ScorePlayer,
  noteIndexAtTimelineBeat,
  type LoopRange,
  type PlaybackContext,
  type PlaybackEvent,
  type PlaybackTransformer,
} from '@duoscore/player';
import { renderScore, type RenderExtension, type WatermarkOptions, type WatermarkSetting } from '@duoscore/render';
import {
  createTranslator,
  detectBrowserLanguage,
  resolveLanguage,
  setStoredLanguage,
  type KnownLanguage,
  type LanguageSetting,
  type TranslationCatalog,
  type Translator,
} from './i18n';
import {
  getStoredInputMethodSetting,
  normalizeInputMethodSetting,
  resolveInputMethod,
  setStoredInputMethodSetting,
  type InputMethod,
  type InputMethodSetting,
} from './input-method';
import { getStoredInputSound, setStoredInputSound } from './input-sound';
import type {
  EditorExtension,
  EditorExtensionApi,
  ExtensionErrorDetail,
  ExtensionPanel,
  ExtensionToolbarAction,
} from './extensions';
import { EDITOR_CSS } from './styles';
import {
  applyThemeToElement,
  getStoredTheme,
  getSystemTheme,
  resolveTheme,
  setStoredTheme,
  watchSystemTheme,
  type ResolvedTheme,
  type ThemeSetting,
} from './theme';
import { normalizeViewMode, normalizeViewSetting, resolveView, setStoredView, type ViewSetting } from './view';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_STEPS,
  clampZoom,
  getStoredZoom,
  setStoredZoom,
  stepZoom,
  zoomToPercent,
} from './zoom';

export type ScoreExportFormat = 'json' | 'musicxml' | 'midi' | 'svg' | 'png' | 'pdf';
export type ScoreExportOptions = PDFExportOptions | SVGExportOptions | PNGExportOptions;

/** Semitone offset from C for staff letter-name input (C4 = 60). */
const STAFF_INPUT_SEMITONES: Record<string, number> = {
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
  a: 9,
  b: 11,
};

function assignScore(target: Score, source: Score): void {
  const record = target as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) delete record[key];
  Object.assign(target, cloneScore(source));
}

function exportFileBaseName(title: string | undefined): string {
  const clean = (title ?? '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return clean || 'duoscore-score';
}

export interface EditorConfig {
  container: HTMLElement;
  /** Initial score (object or JSON string). */
  score?: Score | string | unknown;
  /** `'auto'` (default) uses the saved preference or staff notation; explicit values force a view. */
  view?: ViewSetting;
  /** Input method: `'auto'` (default) follows the current view; `'jianpu'` uses 1–7, `'staff'` uses C D E F G A B. */
  inputMethod?: InputMethodSetting;
  /** Play a short preview sound when inserting notes or changing pitch. Defaults to `true` (or the stored preference). */
  inputSound?: boolean;
  /** Apply plugin playback marks during playback (ornaments, articulations, octave marks, fermata, tremolo). Defaults to `true`. */
  performExtensions?: boolean;
  /** Score zoom factor: `0.5`–`2` (`1` = 100%). Defaults to the stored preference or `1`. */
  zoom?: number;
  lang?: LanguageSetting;
  theme?: ThemeSetting;
  readonly?: boolean;
  /** Render inside a Shadow DOM (default false for the raw editor, true for the web component). */
  shadow?: boolean;
  width?: number;
  rate?: number;
  autofocus?: boolean;
  /** Keep the playing/active note visible by scrolling when playback advances. Defaults to `true`. */
  followPlayback?: boolean;
  /** Show/enable the score file import toolbar button and `importFile` action. Defaults to `true`. */
  importEnabled?: boolean;
  /** Show/enable the export toolbar menu and download methods. Defaults to `true`. */
  exportEnabled?: boolean;
  /** Show/enable light/dark mode switching. When false, always follow the system `prefers-color-scheme`. Defaults to `true`. */
  themeEnabled?: boolean;
  /** Show/enable multi-language switching. When false, always follow the browser/system language. Defaults to `true`. */
  languageEnabled?: boolean;
  /** Optional watermark text or configuration; pass `{ text, enabled: false }` to keep it ready but hidden. */
  watermark?: WatermarkSetting;
  /** Optional editor extensions (e.g. a commercial Studio extension loaded as a separate package). */
  extensions?: EditorExtension[];
  catalogs?: TranslationCatalog;
  onChange?: (score: Score) => void;
  onSelectionChange?: (selection: Selection | null) => void;
  onPlayStateChange?: (playing: boolean) => void;
  onThemeChange?: (theme: ResolvedTheme) => void;
  onLanguageChange?: (lang: KnownLanguage) => void;
  onExtensionError?: (detail: ExtensionErrorDetail) => void;
}

export interface ExternalPlayheadState {
  /** Score position in quarter-note beats. */
  beat?: number;
  /** External audio position in seconds; converted with score tempo/options. */
  seconds?: number;
  /** Explicit note index, or null to clear the highlight. */
  noteIndex?: number | null;
  /** Set false to clear the external highlight when external playback pauses/stops. */
  playing?: boolean;
}

export interface ExternalSyncOptions {
  /** Seconds into the external audio where score beat 0 starts. Defaults to 0. */
  offsetSeconds?: number;
  /** External tempo in BPM if it differs from score.tempo. Defaults to score.tempo. */
  tempo?: number;
}

export interface EditorEvents {
  change: (score: Score) => void;
  selectionChange: (selection: Selection | null) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  end: () => void;
  loop: (iteration: number) => void;
  playStateChange: (playing: boolean) => void;
  loopChange: (range: LoopRange | null) => void;
  viewChange: (view: ViewMode) => void;
  themeChange: (theme: ResolvedTheme) => void;
  languageChange: (lang: KnownLanguage) => void;
  cursorChange: (cursor: number) => void;
  playhead: (noteIndex: number | null) => void;
  extensionError: (detail: ExtensionErrorDetail) => void;
  rateChange: (rate: number) => void;
}

type EditorEventName = keyof EditorEvents;
type Handler = (...args: unknown[]) => void;

const RATE_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const TIME_SIGNATURES: Array<[number, number]> = [
  [4, 4],
  [3, 4],
  [2, 4],
  [6, 8],
  [2, 2],
  [3, 8],
];

const ICONS = {
  play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12 8 5.2Z"/></svg>',
  pause:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  stop: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
  loop: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  undo: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  redo: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
  trash:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
  copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  paste:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6v3H9z"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/></svg>',
  dot: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/></svg>',
  tie: '<svg width="16" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 16c4-11 14-11 18 0"/></svg>',
  sharp: '<span aria-hidden="true" style="font-size:16px;font-weight:700;line-height:1;letter-spacing:-0.5px">♯</span>',
  sound:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  perform: '<span aria-hidden="true" style="font-size:14px;font-weight:700;line-height:1">♫</span>',
  zoomOut: '<span aria-hidden="true" style="font-size:16px;font-weight:700;line-height:1">−</span>',
  zoomIn: '<span aria-hidden="true" style="font-size:15px;font-weight:700;line-height:1">+</span>',
  muted:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none"/><path d="m16 9 5 6M21 9l-5 6"/></svg>',
  grace:
    '<svg width="16" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><text x="3" y="11" font-size="10" font-weight="700" fill="currentColor" stroke="none">1</text><path d="M3 14h8M3 17h8"/><path d="M13 15c1 3 4 5 8 5"/></svg>',
  import:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 20h16"/></svg>',
  sun: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/></svg>',
  globe:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  octaveUp:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V8"/><path d="m6.5 13.5 5.5-5.5 5.5 5.5"/><circle cx="12" cy="4" r="1.3" fill="currentColor" stroke="none"/></svg>',
  octaveDown:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v13"/><path d="m6.5 10.5 5.5 5.5 5.5-5.5"/><circle cx="12" cy="20" r="1.3" fill="currentColor" stroke="none"/></svg>',
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function esc(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sameSelection(a: Selection | null, b: Selection | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.trackIndex !== b.trackIndex || a.start !== b.start || a.end !== b.end) return false;
  const ai = a.indices ?? null;
  const bi = b.indices ?? null;
  if (!ai || !bi) return ai === bi;
  return ai.length === bi.length && ai.every((value, index) => value === bi[index]);
}

function cloneSelection(selection: Selection): Selection {
  const copy: Selection = {
    trackIndex: selection.trackIndex,
    start: selection.start,
    end: selection.end,
  };
  if (selection.indices && selection.indices.length > 0) copy.indices = [...selection.indices];
  return copy;
}

function sameNote(a: Note, b: Note): boolean {
  return a.pitch === b.pitch && a.duration === b.duration && (a.lyric ?? '') === (b.lyric ?? '') && !!a.tie === !!b.tie;
}

function formatRate(rate: number): string {
  return Number.isInteger(rate) ? String(rate) : String(Number(rate.toFixed(2)));
}

function normalizeThemeSetting(theme: ThemeSetting | string | undefined): ThemeSetting {
  return theme === 'light' || theme === 'dark' ? theme : 'auto';
}

function normalizeLangSetting(lang: LanguageSetting | undefined): LanguageSetting {
  return lang && lang !== 'auto' ? lang : 'auto';
}

export class DuoScoreEditor {
  private readonly config: EditorConfig;
  private readonly host: HTMLElement;
  private readonly mountNode: HTMLDivElement;
  private readonly abort = new AbortController();
  private readonly history = new History();
  private readonly listeners = new Map<EditorEventName, Set<Handler>>();
  private readonly player: ScorePlayer;

  private readonly shadowRoot: ShadowRoot | null;
  private readonly styleEl: HTMLStyleElement | null;
  private root!: HTMLDivElement;
  private toolbarEl!: HTMLDivElement;
  private scoreEl!: HTMLDivElement;
  private hintsMainEl!: HTMLSpanElement;
  private hintsMetaEl!: HTMLSpanElement;
  private liveEl!: HTMLDivElement;
  private extensionPanelsEl!: HTMLDivElement;

  private readonly activeExtensions: EditorExtension[] = [];
  private readonly extensionApis = new Map<string, EditorExtensionApi>();
  private readonly extensionToolbarActions = new Map<
    string,
    { extension: EditorExtension; action: ExtensionToolbarAction }
  >();
  private readonly extensionPanels = new Map<
    string,
    { extension: EditorExtension; panel: ExtensionPanel; element: HTMLDivElement }
  >();
  private readonly extensionDisposables = new Set<() => void>();
  private readonly extensionOwnedDisposers = new Map<string, Set<() => void>>();
  private performExtensions = true;
  private zoom = 1;
  private ready = false;

  private score: Score;
  private view: ViewMode;
  private viewSetting: ViewSetting;
  private inputMethodSetting: InputMethodSetting;
  private inputSound: boolean;
  private readonlyMode: boolean;
  private cursor = 0;
  private selection: Selection | null = null;
  private selectionAnchor: number | null = null;
  private loopEnabled = false;
  private inputDuration = 1;
  private inputDot = false;
  private inputOctave = 0;
  private inputStaffOctave = 4;
  private clipboard: Note[] = [];

  private langSetting: LanguageSetting;
  private themeSetting: ThemeSetting;
  private translator: Translator;
  private resolvedTheme: ResolvedTheme;
  private rate: number;
  private watermarkText: string | null = null;
  private watermarkEnabled = false;
  private watermarkStyle: Omit<WatermarkOptions, 'text' | 'enabled'> = {};
  private followPlayback: boolean;
  private importEnabled: boolean;
  private exportEnabled: boolean;
  private themeEnabled: boolean;
  private languageEnabled: boolean;
  private inputGraceDegree = 1;
  private externalPlayingIndex: number | null = null;
  private lastScrolledNoteIndex: number | null = null;
  private externalAudioCleanup: (() => void) | null = null;
  private externalAudioMedia: HTMLMediaElement | null = null;

  private isPlaying = false;
  private playingIndex: number | null = null;
  private lastRenderWidth = 860;
  private resizeObserver: ResizeObserver | null = null;
  private resizeRaf: number | ReturnType<typeof setTimeout> | null = null;
  private themeUnwatch: (() => void) | null = null;
  private destroyed = false;

  constructor(config: EditorConfig) {
    if (!config || !config.container) throw new Error('DuoScoreEditor requires a container element');
    this.config = config;
    this.host = config.container;
    this.viewSetting = normalizeViewSetting(config.view);
    this.view = resolveView(this.viewSetting);
    const configuredInput = normalizeInputMethodSetting(config.inputMethod);
    this.inputMethodSetting = configuredInput === 'auto' ? (getStoredInputMethodSetting() ?? 'auto') : configuredInput;
    this.inputSound = config.inputSound !== undefined ? !!config.inputSound : (getStoredInputSound() ?? true);
    this.zoom = config.zoom !== undefined ? clampZoom(config.zoom) : (getStoredZoom() ?? 1);
    this.readonlyMode = !!config.readonly;
    this.langSetting = normalizeLangSetting(config.lang);
    this.themeSetting = normalizeThemeSetting(config.theme);
    this.themeEnabled = config.themeEnabled !== false;
    this.languageEnabled = config.languageEnabled !== false;
    this.score = config.score !== undefined ? scoreFromJSON(config.score) : createEmptyScore();
    this.translator = createTranslator(this.resolveEffectiveLanguage(), config.catalogs);
    this.resolvedTheme = this.resolveEffectiveTheme();
    this.followPlayback = config.followPlayback !== false;
    this.performExtensions = config.performExtensions !== false;
    this.importEnabled = config.importEnabled !== false;
    this.exportEnabled = config.exportEnabled !== false;
    this.applyWatermarkSetting(config.watermark);

    // Mount into Shadow DOM or a scoped light DOM node.
    this.mountNode = document.createElement('div');
    this.mountNode.className = 'ds-mount';
    if (config.shadow) {
      const shadow = this.host.shadowRoot ?? this.host.attachShadow({ mode: 'open' });
      this.shadowRoot = shadow;
      this.styleEl = document.createElement('style');
      this.styleEl.setAttribute('data-duoscore-style', '');
      this.styleEl.textContent = EDITOR_CSS;
      shadow.appendChild(this.styleEl);
      shadow.appendChild(this.mountNode);
    } else {
      this.shadowRoot = null;
      this.styleEl = null;
      this.ensureLightDomStyle();
      this.host.appendChild(this.mountNode);
    }

    this.buildDom();

    this.player = new ScorePlayer({ rate: config.rate ?? 1, intervalMs: 25, lookaheadMs: 200, leadInMs: 40 });
    this.rate = this.player.getRate();
    this.bindPlayer();

    this.activateConfiguredExtensions(config.extensions);
    this.syncPlaybackTransformers();
    this.player.setScore(this.score, 0);

    this.renderToolbar();
    this.renderScore();

    this.attachEvents();
    this.setupResizeObserver();
    this.watchTheme();
    this.watchLanguage();
    this.ready = true;

    if (config.autofocus) {
      // Defer so the host can finish laying out.
      if (typeof queueMicrotask === 'function') queueMicrotask(() => this.focusScore());
      else setTimeout(() => this.focusScore(), 0);
    }
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  loadScore(input: Score | string | unknown): void {
    const next = scoreFromJSON(input);
    if (this.player.isPlaying()) this.player.pause();
    this.score = next;
    this.cursor = 0;
    this.selection = null;
    this.selectionAnchor = null;
    this.loopEnabled = false;
    this.inputDuration = 1;
    this.inputDot = false;
    this.inputOctave = 0;
    this.inputStaffOctave = 4;
    this.playingIndex = null;
    this.history.clear();
    this.player.setScore(this.score, 0);
    this.syncPlayerLoop();
    this.renderToolbar();
    this.renderScore();
    this.emit('change', cloneScore(this.score));
  }

  getScore(): Score {
    return cloneScore(this.score);
  }

  setView(view: ViewMode, options: { persist?: boolean } = {}): void {
    const next = normalizeViewMode(view);
    if (options.persist) setStoredView(next);
    this.applyView(next);
  }

  /** Change the view setting (`'auto'` re-resolves the stored/default preference). */
  setViewSetting(setting: ViewSetting): void {
    this.viewSetting = normalizeViewSetting(setting);
    this.applyView(resolveView(this.viewSetting));
  }

  getView(): ViewMode {
    return this.view;
  }

  /** Change input method (`'auto'` follows the active view; `'jianpu'` uses 1–7; `'staff'` uses C–B). */
  setInputMethod(setting: InputMethodSetting, options: { persist?: boolean } = {}): void {
    const next = normalizeInputMethodSetting(setting);
    if (options.persist) setStoredInputMethodSetting(next);
    if (next === this.inputMethodSetting) {
      this.syncToolbar();
      return;
    }
    this.inputMethodSetting = next;
    this.syncToolbar();
  }

  getInputMethodSetting(): InputMethodSetting {
    return this.inputMethodSetting;
  }

  getInputMethod(): InputMethod {
    return resolveInputMethod(this.inputMethodSetting, this.view);
  }

  /** Enable/disable the short preview sound played while entering or repitching notes. */
  setInputSound(enabled: boolean, options: { persist?: boolean } = {}): void {
    const next = !!enabled;
    if (options.persist) setStoredInputSound(next);
    if (next === this.inputSound) {
      this.syncToolbar();
      return;
    }
    this.inputSound = next;
    this.syncToolbar();
  }

  isInputSoundEnabled(): boolean {
    return this.inputSound;
  }

  /** Enable/disable applying plugin playback marks (ornaments, articulations, octave marks, fermata, tremolo). */
  setPerformExtensions(enabled: boolean): void {
    const next = !!enabled;
    if (next === this.performExtensions) {
      this.syncToolbar();
      return;
    }
    this.performExtensions = next;
    this.syncPlaybackTransformers();
    this.syncToolbar();
  }

  isPerformExtensionsEnabled(): boolean {
    return this.performExtensions;
  }

  /** Set score zoom (`0.5`–`2`, where `1` = 100%). Does not affect SVG/PDF/PNG exports. */
  setZoom(zoom: number, options: { persist?: boolean } = {}): void {
    const next = clampZoom(zoom);
    if (options.persist) setStoredZoom(next);
    if (next === this.zoom) {
      this.applyScoreZoom();
      this.syncToolbar();
      return;
    }
    this.zoom = next;
    this.applyScoreZoom();
    this.syncToolbar();
  }

  getZoom(): number {
    return this.zoom;
  }

  getZoomPercent(): number {
    return zoomToPercent(this.zoom);
  }

  private applyView(next: ViewMode): void {
    if (next === this.view) {
      this.root?.setAttribute('data-view', next);
      this.syncToolbar();
      return;
    }
    this.view = next;
    this.root.setAttribute('data-view', next);
    this.renderScore();
    this.syncToolbar();
    this.emit('viewChange', next);
  }

  setReadonly(readonly: boolean): void {
    const next = !!readonly;
    if (next === this.readonlyMode) return;
    this.readonlyMode = next;
    this.root.setAttribute('data-readonly', String(next));
    this.renderToolbar();
    this.renderScore();
  }

  isReadonly(): boolean {
    return this.readonlyMode;
  }

  private resolveEffectiveLanguage(): KnownLanguage {
    return this.languageEnabled ? resolveLanguage(this.langSetting) : detectBrowserLanguage();
  }

  private resolveEffectiveTheme(): ResolvedTheme {
    return this.themeEnabled ? resolveTheme(this.themeSetting) : getSystemTheme();
  }

  setLanguage(setting: LanguageSetting): void {
    if (!this.languageEnabled) return;
    this.langSetting = normalizeLangSetting(setting);
    this.applyLanguage(resolveLanguage(this.langSetting));
  }

  getLanguage(): KnownLanguage {
    return this.translator.lang;
  }

  setTheme(setting: ThemeSetting): void {
    if (!this.themeEnabled) return;
    this.themeSetting = normalizeThemeSetting(setting);
    this.applyResolvedTheme(resolveTheme(this.themeSetting));
    this.renderToolbar();
  }

  getTheme(): ResolvedTheme {
    return this.resolvedTheme;
  }

  /** Show/enable or hide/disable the theme switch. When disabled the editor always follows the OS color scheme. */
  setThemeEnabled(enabled: boolean): void {
    const next = !!enabled;
    if (next === this.themeEnabled) return;
    this.themeEnabled = next;
    this.applyResolvedTheme(this.resolveEffectiveTheme());
    this.renderToolbar();
  }

  isThemeEnabled(): boolean {
    return this.themeEnabled;
  }

  /** Show/enable or hide/disable multi-language switching. When disabled the editor always follows the browser language. */
  setLanguageEnabled(enabled: boolean): void {
    const next = !!enabled;
    if (next === this.languageEnabled) return;
    this.languageEnabled = next;
    this.applyLanguage(this.resolveEffectiveLanguage());
  }

  isLanguageEnabled(): boolean {
    return this.languageEnabled;
  }

  setRate(rate: number): void {
    this.player.setRate(rate);
    this.rate = this.player.getRate();
    this.syncToolbar();
    this.emit('rateChange', this.rate);
  }

  getRate(): number {
    return this.rate;
  }

  private applyWatermarkSetting(setting: WatermarkSetting | undefined): void {
    if (setting === undefined || setting === null || setting === false) {
      this.watermarkText = null;
      this.watermarkEnabled = false;
      this.watermarkStyle = {};
      return;
    }
    if (typeof setting === 'string') {
      const text = setting.trim();
      this.watermarkText = text || null;
      this.watermarkEnabled = !!text;
      this.watermarkStyle = {};
      return;
    }
    const text = typeof setting.text === 'string' ? setting.text.trim() : '';
    this.watermarkText = text || null;
    this.watermarkEnabled = !!text && setting.enabled !== false;
    this.watermarkStyle = {
      opacity: setting.opacity,
      fontSize: setting.fontSize,
      angle: setting.angle,
      color: setting.color,
    };
  }

  private currentWatermark(): WatermarkSetting {
    if (!this.watermarkText) return null;
    return { ...this.watermarkStyle, text: this.watermarkText, enabled: this.watermarkEnabled };
  }

  /** Set or clear the watermark. Accepts a string, `{ text, enabled, ... }`, or `null` to remove it. */
  setWatermark(watermark: WatermarkSetting | undefined): void {
    this.applyWatermarkSetting(watermark);
    this.renderScore();
  }

  /** Show or hide the currently configured watermark without removing its text/options. */
  setWatermarkEnabled(enabled: boolean): void {
    this.watermarkEnabled = !!enabled;
    this.renderScore();
  }

  /** Return the configured watermark (including its enabled flag), or null if none was configured. */
  getWatermark(): WatermarkOptions | null {
    if (!this.watermarkText) return null;
    return { ...this.watermarkStyle, text: this.watermarkText, enabled: this.watermarkEnabled };
  }

  /** Whether a watermark is configured and currently visible. */
  isWatermarkEnabled(): boolean {
    return !!this.watermarkText && this.watermarkEnabled;
  }

  /** Show/enable or hide/disable the score import button and `importFile` action. */
  setImportEnabled(enabled: boolean): void {
    this.importEnabled = !!enabled;
    this.renderToolbar();
  }

  isImportEnabled(): boolean {
    return this.importEnabled;
  }

  /** Show/enable or hide/disable the export menu and browser download methods. */
  setExportEnabled(enabled: boolean): void {
    this.exportEnabled = !!enabled;
    this.renderToolbar();
  }

  isExportEnabled(): boolean {
    return this.exportEnabled;
  }

  private readFileText(file: File): Promise<string> {
    if (typeof file.text === 'function') return file.text();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }

  private readFileBytes(file: File): Promise<Uint8Array> {
    if (typeof file.arrayBuffer === 'function') {
      return file.arrayBuffer().then((buffer) => new Uint8Array(buffer));
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Import a local score file (`.json`, `.musicxml` / `.xml`, `.mid` / `.midi`).
   * Returns true when the score was loaded and false when import is disabled or parsing fails.
   */
  async importFile(file: File): Promise<boolean> {
    if (!this.importEnabled) return false;
    try {
      const name = (file.name || '').toLowerCase();
      const dot = name.lastIndexOf('.');
      const ext = dot >= 0 ? name.slice(dot + 1) : '';
      let score: Score;
      if (ext === 'json') {
        score = scoreFromJSON(await this.readFileText(file));
      } else if (ext === 'musicxml' || ext === 'xml') {
        score = importMusicXML(await this.readFileText(file));
      } else if (ext === 'mid' || ext === 'midi') {
        score = importMIDI(await this.readFileBytes(file));
      } else {
        const bytes = await this.readFileBytes(file);
        const head = new TextDecoder().decode(bytes.subarray(0, 64)).trim();
        if (head.startsWith('{') || head.startsWith('[')) {
          score = scoreFromJSON(new TextDecoder().decode(bytes));
        } else if (head.startsWith('<')) {
          score = importMusicXML(new TextDecoder().decode(bytes));
        } else if (head.startsWith('MThd')) {
          score = importMIDI(bytes);
        } else {
          throw new Error('Unsupported score file format');
        }
      }
      this.loadScore(score);
      this.announce(this.translator.t('import.success', { title: score.title || '' }));
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const text = this.translator.t('import.error', { message });
      this.announce(text);
      if (this.hintsMetaEl) {
        this.hintsMetaEl.textContent = text;
        this.hintsMetaEl.setAttribute('data-active', 'true');
      }
      return false;
    }
  }

  /** Update the score title (song name). Empty/whitespace clears the title. */
  setTitle(title: string): void {
    if (this.readonlyMode) return;
    this.setMetaValue('title', title.trim(), 'Set title');
  }

  /** Update the score composer/author credit. Empty/whitespace clears it. */
  setComposer(composer: string): void {
    if (this.readonlyMode) return;
    this.setMetaValue('composer', composer.trim(), 'Set composer');
  }

  /** Serialize the current score in the requested format. PDF and PNG export are async. */
  exportScore(format?: 'json'): string;
  exportScore(format: 'musicxml'): string;
  exportScore(format: 'midi'): Uint8Array;
  exportScore(format: 'svg', options?: SVGExportOptions): string;
  exportScore(format: 'pdf', options?: PDFExportOptions): Promise<Uint8Array>;
  exportScore(format: 'png', options?: PNGExportOptions): Promise<Uint8Array>;
  exportScore(format: ScoreExportFormat, options?: ScoreExportOptions): string | Uint8Array | Promise<Uint8Array>;
  exportScore(
    format: ScoreExportFormat = 'json',
    options: ScoreExportOptions = {},
  ): string | Uint8Array | Promise<Uint8Array> {
    if (format === 'musicxml') return scoreToMusicXML(this.score);
    if (format === 'midi') {
      const transformers = this.playbackTransformers();
      return scoreToMIDI(this.score, transformers.length > 0 ? { playbackTransformers: transformers } : {});
    }
    if (format === 'svg') return this.exportSVG(options as SVGExportOptions);
    if (format === 'pdf') return this.exportPDF(options as PDFExportOptions);
    if (format === 'png') return this.exportPNG(options as PNGExportOptions);
    return scoreToJSON(this.score, true);
  }

  exportJSON(): string {
    return this.exportScore('json');
  }

  exportMusicXML(): string {
    return this.exportScore('musicxml');
  }

  exportMIDI(): Uint8Array {
    return this.exportScore('midi');
  }

  /** Export a standalone themed SVG of the current view. */
  exportSVG(options: SVGExportOptions = {}): string {
    const extensions = options.extensions ?? this.getRenderExtensions();
    return scoreToSVG(this.score, {
      view: this.view,
      watermark: this.currentWatermark(),
      ...options,
      extensions: extensions.length > 0 ? extensions : undefined,
    });
  }

  /** Export a rasterized PNG of the current view (browser Canvas). */
  exportPNG(options: PNGExportOptions = {}): Promise<Uint8Array> {
    const extensions = options.extensions ?? this.getRenderExtensions();
    return scoreToPNG(this.score, {
      view: this.view,
      watermark: this.currentWatermark(),
      ...options,
      extensions: extensions.length > 0 ? extensions : undefined,
    });
  }

  /** Export a paginated PDF of the current view (browser Canvas rasterization). */
  exportPDF(options: PDFExportOptions = {}): Promise<Uint8Array> {
    const extensions = options.extensions ?? this.getRenderExtensions();
    return scoreToPDF(this.score, {
      view: this.view,
      watermark: this.currentWatermark(),
      ...options,
      extensions: extensions.length > 0 ? extensions : undefined,
    });
  }

  /** Trigger a browser download for JSON, MusicXML, MIDI, SVG, PNG or PDF. Available in read-only mode too. */
  downloadScore(format: ScoreExportFormat = 'json', options: ScoreExportOptions = {}): Promise<void> | void {
    if (!this.exportEnabled) return;
    if (format === 'pdf') return this.downloadPDF(options as PDFExportOptions);
    if (format === 'png') return this.downloadPNG(options as PNGExportOptions);
    if (format === 'svg') {
      this.downloadSVG(options as SVGExportOptions);
      return;
    }
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return;
    }
    const midiTransformers = format === 'midi' ? this.playbackTransformers() : [];
    const data =
      format === 'musicxml'
        ? scoreToMusicXML(this.score)
        : format === 'midi'
          ? scoreToMIDI(this.score, midiTransformers.length > 0 ? { playbackTransformers: midiTransformers } : {})
          : scoreToJSON(this.score, true);
    const extension = format === 'musicxml' ? 'musicxml' : format === 'midi' ? 'mid' : 'json';
    const mime =
      format === 'musicxml'
        ? 'application/vnd.recordare.musicxml+xml'
        : format === 'midi'
          ? 'audio/midi'
          : 'application/json';
    let part: BlobPart;
    if (typeof data === 'string') {
      part = data;
    } else {
      const copy = new Uint8Array(data.byteLength);
      copy.set(data);
      part = copy.buffer as ArrayBuffer;
    }
    this.saveBlob(new Blob([part], { type: mime }), `${exportFileBaseName(this.score.title)}.${extension}`);
  }

  /** Render and download an SVG of the current score view. */
  downloadSVG(options: SVGExportOptions = {}): void {
    if (!this.exportEnabled) return;
    const svg = this.exportSVG(options);
    this.saveBlob(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `${exportFileBaseName(this.score.title)}.svg`,
    );
  }

  /** Render and download a PNG of the current score view. */
  async downloadPNG(options: PNGExportOptions = {}): Promise<void> {
    if (!this.exportEnabled) return;
    const bytes = await this.exportPNG(options);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    this.saveBlob(new Blob([copy.buffer], { type: 'image/png' }), `${exportFileBaseName(this.score.title)}.png`);
  }

  /** Render and download a PDF of the current score view. */
  async downloadPDF(options: PDFExportOptions = {}): Promise<void> {
    if (!this.exportEnabled) return;
    const bytes = await this.exportPDF(options);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    this.saveBlob(new Blob([copy.buffer], { type: 'application/pdf' }), `${exportFileBaseName(this.score.title)}.pdf`);
  }

  private saveBlob(blob: Blob, filename: string): void {
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private pauseExternalMedia(): void {
    const media = this.externalAudioMedia;
    if (media && !media.paused) media.pause();
  }

  play(fromNoteIndex?: number): void {
    this.pauseExternalMedia();
    if (fromNoteIndex !== undefined) this.player.play(fromNoteIndex);
    else this.player.play();
  }

  pause(): void {
    this.player.pause();
    this.pauseExternalMedia();
  }

  stop(): void {
    this.player.stop();
    this.pauseExternalMedia();
  }

  togglePlay(): void {
    if (this.player.isPlaying()) this.pause();
    else this.play();
  }

  playFromNote(index: number): void {
    this.player.seekToNote(index);
    this.play();
  }

  setLoopRange(start: number, end: number): void {
    const notes = this.notes();
    const a = clamp(Math.trunc(Math.min(start, end)), 0, notes.length);
    const b = clamp(Math.trunc(Math.max(start, end)), 0, notes.length);
    if (b <= a) return;
    this.selection = { trackIndex: 0, start: a, end: b };
    this.selectionAnchor = a;
    this.loopEnabled = true;
    this.syncPlayerLoop();
    this.emit('selectionChange', cloneSelection(this.selection));
    this.emit('loopChange', this.getLoop());
    this.renderScore();
    this.syncToolbar();
  }

  clearLoop(): void {
    this.loopEnabled = false;
    this.syncPlayerLoop();
    this.emit('loopChange', null);
    this.renderScore();
    this.syncToolbar();
  }

  getLoop(): LoopRange | null {
    if (!this.loopEnabled || !this.selection || this.selection.indices) return null;
    return { start: this.selection.start, end: this.selection.end };
  }

  getSelection(): Selection | null {
    return this.selection ? cloneSelection(this.selection) : null;
  }

  /** Flat list of selected note indices (works for both range and multi-select). */
  getSelectedIndices(): number[] {
    return this.selection ? selectionIndices(this.selection) : [];
  }

  setSelection(selection: Selection | null): void {
    const clamped = selection ? clampSelection(selection, this.notes().length) : null;
    this.selection = clamped;
    this.selectionAnchor = clamped ? clamped.start : null;
    this.loopEnabled = !!clamped && !clamped.indices;
    this.syncPlayerLoop();
    this.emit('selectionChange', clamped ? cloneSelection(clamped) : null);
    this.emit('loopChange', this.getLoop());
    this.renderScore();
    this.syncToolbar();
  }

  clearSelection(): void {
    if (!this.selection) return;
    this.selection = null;
    this.selectionAnchor = null;
    this.loopEnabled = false;
    this.syncPlayerLoop();
    this.emit('selectionChange', null);
    this.emit('loopChange', null);
    this.renderScore();
    this.syncToolbar();
  }

  undo(): void {
    if (this.readonlyMode || !this.history.canUndo()) return;
    this.resetSelection();
    this.history.undo(this.score);
    this.afterEdit();
  }

  redo(): void {
    if (this.readonlyMode || !this.history.canRedo()) return;
    this.resetSelection();
    this.history.redo(this.score);
    this.afterEdit();
  }

  focusScore(): void {
    try {
      this.scoreEl.focus({ preventScroll: true });
    } catch {
      this.scoreEl.focus();
    }
  }

  getPlayer(): ScorePlayer {
    return this.player;
  }

  /** Enable/disable automatic scrolling to keep the playing note visible. */
  setFollowPlayback(enabled: boolean): void {
    this.followPlayback = !!enabled;
    if (this.followPlayback) {
      const active = this.activePlayingIndex();
      if (active !== null) this.scrollToNote(active);
    }
  }

  isFollowPlayback(): boolean {
    return this.followPlayback;
  }

  /** Scroll a note into view inside its scroll container/page. */
  scrollToNote(noteIndex: number, behavior: ScrollBehavior = 'smooth'): void {
    if (!Number.isFinite(noteIndex)) return;
    const el = this.scoreEl?.querySelector(`[data-note-index="${Math.trunc(noteIndex)}"]`) as HTMLElement | null;
    if (!el) return;
    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior, block: 'nearest', inline: 'nearest' });
    }
  }

  /**
   * Sync the score highlight/scroll position with an external audio or instrument source.
   * Pass `{ beat }`, `{ seconds }` (using score tempo or `options.tempo`), `{ noteIndex }`,
   * or `{ playing: false }` / `null` to clear the highlight.
   */
  setExternalPlayhead(state: ExternalPlayheadState | null, options: ExternalSyncOptions = {}): void {
    if (!state || state.playing === false || state.noteIndex === null) {
      this.clearExternalPlayhead();
      return;
    }

    let nextIndex: number | null | undefined;
    if (state.noteIndex !== undefined) {
      nextIndex = state.noteIndex;
    } else {
      let beat: number | undefined;
      if (state.beat !== undefined) beat = state.beat;
      else if (state.seconds !== undefined && Number.isFinite(state.seconds)) {
        const tempo = options.tempo ?? this.score.tempo;
        beat = ((state.seconds - (options.offsetSeconds ?? 0)) * tempo) / 60;
      }
      if (beat === undefined) return;
      if (!Number.isFinite(beat) || beat < 0) nextIndex = null;
      else nextIndex = noteIndexAtTimelineBeat(this.player.getTimeline(), beat);
    }
    if (nextIndex === undefined) return;

    const notes = this.notes();
    if (nextIndex === null || notes.length === 0) {
      this.clearExternalPlayhead();
      return;
    }
    nextIndex = clamp(Math.trunc(nextIndex), 0, notes.length - 1);

    if (this.player.isPlaying()) this.player.pause();
    const changed = this.externalPlayingIndex !== nextIndex;
    this.externalPlayingIndex = nextIndex;
    if (changed) {
      this.updatePlayingHighlight();
      this.emit('playhead', nextIndex);
    }
  }

  /**
   * Follow an external `<audio>` / `<video>` element: highlight notes from `media.currentTime`
   * using score tempo (or `options.tempo`) and optional `offsetSeconds`.
   * Returns a cleanup function that detaches the listeners and clears the external highlight.
   */
  attachAudioElement(media: HTMLMediaElement, options: ExternalSyncOptions = {}): () => void {
    this.externalAudioCleanup?.();
    let disposed = false;
    let frame: number | null = null;
    let timeout: ReturnType<typeof setTimeout> | null = null;

    const cancelFrame = (): void => {
      if (frame !== null) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
        frame = null;
      }
      if (timeout !== null) {
        clearTimeout(timeout);
        timeout = null;
      }
    };

    const sync = (): void => {
      if (disposed) return;
      if (media.paused || media.ended) {
        this.setExternalPlayhead({ playing: false });
        return;
      }
      this.setExternalPlayhead({ seconds: media.currentTime, playing: true }, options);
    };

    const tick = (): void => {
      if (disposed) return;
      sync();
      if (media.paused || media.ended) return;
      if (typeof requestAnimationFrame === 'function') {
        frame = requestAnimationFrame(tick);
      } else {
        timeout = setTimeout(tick, 30);
      }
    };

    const onPlay = (): void => {
      if (this.player.isPlaying()) this.player.pause();
      cancelFrame();
      tick();
    };
    const onPause = (): void => {
      cancelFrame();
      sync();
    };
    const onSeeked = (): void => {
      if (!media.paused && !media.ended) sync();
    };

    const cleanup = (): void => {
      if (disposed) return;
      disposed = true;
      cancelFrame();
      media.removeEventListener('play', onPlay);
      media.removeEventListener('pause', onPause);
      media.removeEventListener('ended', onPause);
      media.removeEventListener('seeked', onSeeked);
      if (this.externalAudioMedia === media) this.externalAudioMedia = null;
      if (this.externalAudioCleanup === cleanup) {
        this.externalAudioCleanup = null;
        this.clearExternalPlayhead();
      }
    };

    this.externalAudioCleanup = cleanup;
    this.externalAudioMedia = media;
    media.addEventListener('play', onPlay);
    media.addEventListener('pause', onPause);
    media.addEventListener('ended', onPause);
    media.addEventListener('seeked', onSeeked);
    if (!media.paused && !media.ended) tick();
    return cleanup;
  }

  /** Detach the currently attached external audio element, if any. */
  detachAudioElement(): void {
    this.externalAudioCleanup?.();
  }

  on<K extends EditorEventName>(event: K, handler: EditorEvents[K]): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as unknown as Handler);
    return () => this.off(event, handler);
  }

  off<K extends EditorEventName>(event: K, handler: EditorEvents[K]): void {
    this.listeners.get(event)?.delete(handler as unknown as Handler);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.disposeExtensions();
    this.externalAudioCleanup?.();
    this.externalAudioCleanup = null;
    this.abort.abort();
    this.themeUnwatch?.();
    this.themeUnwatch = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.resizeRaf !== null) {
      if (typeof cancelAnimationFrame === 'function' && typeof this.resizeRaf === 'number') {
        cancelAnimationFrame(this.resizeRaf);
      } else {
        clearTimeout(this.resizeRaf as ReturnType<typeof setTimeout>);
      }
      this.resizeRaf = null;
    }
    this.player.dispose();
    this.listeners.clear();
    this.mountNode.remove();
    if (this.styleEl) this.styleEl.remove();
  }

  // ---------------------------------------------------------------------------
  // DOM construction
  // ---------------------------------------------------------------------------

  private ensureLightDomStyle(): void {
    const id = 'duoscore-editor-style';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.setAttribute('data-duoscore-style', '');
    style.textContent = EDITOR_CSS;
    document.head.appendChild(style);
  }

  private buildDom(): void {
    this.root = document.createElement('div');
    this.root.className = 'ds-root';
    this.root.setAttribute('data-duoscore-theme', this.resolvedTheme);
    this.root.style.colorScheme = this.resolvedTheme;
    this.root.setAttribute('data-view', this.view);
    this.root.setAttribute('data-zoom', String(zoomToPercent(this.zoom)));
    this.root.setAttribute('data-readonly', String(this.readonlyMode));
    this.root.innerHTML = `
<div class="ds-toolbar" role="toolbar" data-role="toolbar"></div>
<div class="ds-extension-panels" data-role="extension-panels"></div>
<div class="ds-score-wrap">
  <div class="ds-score" role="application" tabindex="0" data-role="score"></div>
</div>
<div class="ds-hints">
  <span class="ds-hints-main" data-role="hints-main"></span>
  <span class="ds-hints-meta" data-role="hints-meta" data-active="false"></span>
</div>
<div class="ds-live" aria-live="polite" data-role="live"></div>`;
    this.mountNode.appendChild(this.root);
    this.toolbarEl = this.root.querySelector('[data-role="toolbar"]') as HTMLDivElement;
    this.extensionPanelsEl = this.root.querySelector('[data-role="extension-panels"]') as HTMLDivElement;
    this.scoreEl = this.root.querySelector('[data-role="score"]') as HTMLDivElement;
    this.hintsMainEl = this.root.querySelector('[data-role="hints-main"]') as HTMLSpanElement;
    this.hintsMetaEl = this.root.querySelector('[data-role="hints-meta"]') as HTMLSpanElement;
    this.liveEl = this.root.querySelector('[data-role="live"]') as HTMLDivElement;
    this.scoreEl.setAttribute('aria-label', this.translator.t('aria.score'));
  }

  private renderToolbar(): void {
    const t = this.translator.t;
    const readonly = this.readonlyMode;
    const rateOptions = Array.from(new Set([...RATE_OPTIONS, this.rate])).sort((a, b) => a - b);
    const zoomOptions = Array.from(new Set([...ZOOM_STEPS, this.zoom])).sort((a, b) => a - b);
    const tsString = `${this.score.timeSignature[0]}/${this.score.timeSignature[1]}`;
    const timeOptions = TIME_SIGNATURES.map(([n, d]) => `${n}/${d}`);
    if (!timeOptions.includes(tsString)) timeOptions.push(tsString);
    const key = normalizeKey(this.score.key);

    const parts: string[] = [];
    if (!readonly) {
      parts.push('<div class="ds-meta-group">');
      parts.push(
        `<label class="ds-field ds-meta-field"><span class="ds-field-label">${esc(
          t('toolbar.title'),
        )}</span><input class="ds-input" type="text" data-action="title" value="${esc(
          this.score.title ?? '',
        )}" placeholder="${esc(t('toolbar.titlePlaceholder'))}" aria-label="${esc(
          t('toolbar.title'),
        )}" autocomplete="off"/></label>`,
      );
      parts.push(
        `<label class="ds-field ds-meta-field"><span class="ds-field-label">${esc(
          t('toolbar.composer'),
        )}</span><input class="ds-input" type="text" data-action="composer" value="${esc(
          this.score.composer ?? '',
        )}" placeholder="${esc(t('toolbar.composerPlaceholder'))}" aria-label="${esc(
          t('toolbar.composer'),
        )}" autocomplete="off"/></label>`,
      );
      parts.push('</div>');
    }
    parts.push('<div class="ds-group">');
    parts.push(
      `<button type="button" class="ds-btn ds-btn-primary" data-action="play" aria-label="${esc(t('aria.playPause'))}" title="${esc(
        t('aria.playPause'),
      )}"><span data-icon="play">${ICONS.play}</span><span class="ds-btn-label" data-label="play">${esc(t('toolbar.play'))}</span></button>`,
    );
    parts.push(
      `<button type="button" class="ds-btn ds-btn-icon" data-action="stop" title="${esc(t('toolbar.stop'))}" aria-label="${esc(
        t('toolbar.stop'),
      )}">${ICONS.stop}</button>`,
    );
    parts.push(
      `<button type="button" class="ds-btn ds-btn-loop" data-action="loop" aria-pressed="false" title="${esc(
        t('toolbar.loop'),
      )}">${ICONS.loop}<span class="ds-btn-label">${esc(t('toolbar.loop'))}</span></button>`,
    );
    parts.push(
      `<select class="ds-select" data-action="rate" aria-label="${esc(t('toolbar.rate'))}" title="${esc(t('toolbar.rate'))}">${rateOptions
        .map(
          (value) =>
            `<option value="${value}"${Math.abs(value - this.rate) < 1e-6 ? ' selected' : ''}>${formatRate(value)}×</option>`,
        )
        .join('')}</select>`,
    );
    parts.push('</div>');

    if (!readonly) {
      parts.push('<div class="ds-sep"></div><div class="ds-group">');
      parts.push(
        this.fieldSelect(
          'key',
          t('toolbar.key'),
          KEY_CHOICES.map(
            (offset) =>
              `<option value="${offset}"${offset === key ? ' selected' : ''}>1=${esc(keyName(offset))}</option>`,
          ).join(''),
        ),
      );
      parts.push(
        this.fieldSelect(
          'time',
          t('toolbar.time'),
          timeOptions
            .map((ts) => `<option value="${ts}"${ts === tsString ? ' selected' : ''}>${esc(ts)}</option>`)
            .join(''),
        ),
      );
      parts.push(
        `<label class="ds-field"><span class="ds-field-label">${esc(t('toolbar.tempo'))}</span><input class="ds-input" type="number" data-action="tempo" min="20" max="400" step="1" inputmode="numeric" value="${
          this.score.tempo
        }" aria-label="${esc(t('toolbar.tempo'))}" title="${esc(t('toolbar.tempo'))}"/></label>`,
      );
      parts.push('</div><div class="ds-sep"></div><div class="ds-group">');
      parts.push(
        this.fieldSelect(
          'duration',
          t('toolbar.duration'),
          DURATION_CHOICES.map(
            (choice) =>
              `<option value="${choice.value}"${Math.abs(choice.value - this.inputDuration) < 1e-6 ? ' selected' : ''}>${esc(
                t(`duration.${choice.id}`),
              )}</option>`,
          ).join(''),
        ),
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="dot" aria-pressed="false" title="${esc(t('toolbar.dot'))}">${ICONS.dot}<span class="ds-btn-label">${esc(
          t('toolbar.dot'),
        )}</span></button>`,
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="rest" title="${esc(t('toolbar.rest'))}"><span class="ds-rest-glyph" aria-hidden="true" style="font-weight:700;font-size:13px">0</span><span class="ds-btn-label">${esc(
          t('toolbar.rest'),
        )}</span></button>`,
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="tie" aria-pressed="false" title="${esc(t('toolbar.tie'))}">${ICONS.tie}<span class="ds-btn-label">${esc(
          t('toolbar.tie'),
        )}</span></button>`,
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="sharp" aria-pressed="false" title="${esc(
          t('toolbar.sharpHint'),
        )}" aria-label="${esc(t('toolbar.sharpHint'))}">${ICONS.sharp}<span class="ds-btn-label">${esc(
          t('toolbar.sharp'),
        )}</span></button>`,
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="grace" aria-pressed="false" title="${esc(
          t('toolbar.graceHint'),
        )}" aria-label="${esc(t('toolbar.graceHint'))}">${ICONS.grace}<span class="ds-btn-label">${esc(
          t('toolbar.grace'),
        )}</span></button>`,
      );
      parts.push(
        `<select class="ds-select ds-grace-degree" data-action="grace-degree" aria-label="${esc(
          t('toolbar.graceDegree'),
        )}" title="${esc(t('toolbar.graceDegree'))}"><option value="0">${esc(t('toolbar.graceNone'))}</option>${[
          1, 2, 3, 4, 5, 6, 7,
        ]
          .map((degree) => `<option value="${degree}">${degree}</option>`)
          .join('')}</select>`,
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="octave-down" title="${esc(
          t('toolbar.octaveDown'),
        )}" aria-label="${esc(t('toolbar.octaveDown'))}">${ICONS.octaveDown}<span class="ds-btn-label">${esc(
          t('toolbar.octaveDownLabel'),
        )}</span></button>`,
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="octave-up" title="${esc(
          t('toolbar.octaveUp'),
        )}" aria-label="${esc(t('toolbar.octaveUp'))}">${ICONS.octaveUp}<span class="ds-btn-label">${esc(
          t('toolbar.octaveUpLabel'),
        )}</span></button>`,
      );
      parts.push('</div><div class="ds-sep"></div><div class="ds-group">');
      parts.push(this.iconButton('undo', t('toolbar.undo'), ICONS.undo));
      parts.push(this.iconButton('redo', t('toolbar.redo'), ICONS.redo));
      parts.push(
        `<button type="button" class="ds-btn" data-action="copy" title="${esc(t('toolbar.copy'))} (Ctrl/⌘+C)" aria-label="${esc(
          t('toolbar.copy'),
        )}">${ICONS.copy}<span class="ds-btn-label">${esc(t('toolbar.copy'))}</span></button>`,
      );
      parts.push(
        `<button type="button" class="ds-btn" data-action="paste" title="${esc(t('toolbar.paste'))} (Ctrl/⌘+V)" aria-label="${esc(
          t('toolbar.paste'),
        )}">${ICONS.paste}<span class="ds-btn-label">${esc(t('toolbar.paste'))}</span></button>`,
      );
      parts.push(this.iconButton('delete', t('toolbar.delete'), ICONS.trash));
      parts.push(
        `<button type="button" class="ds-btn ds-btn-icon" data-action="transpose-down" title="${esc(t('toolbar.transposeDown'))}" aria-label="${esc(
          t('toolbar.transposeDown'),
        )}"><span aria-hidden="true" style="font-size:11px;font-weight:700">♯↓</span></button>`,
      );
      parts.push(
        `<button type="button" class="ds-btn ds-btn-icon" data-action="transpose-up" title="${esc(t('toolbar.transposeUp'))}" aria-label="${esc(
          t('toolbar.transposeUp'),
        )}"><span aria-hidden="true" style="font-size:11px;font-weight:700">♯↑</span></button>`,
      );
      parts.push('</div><div class="ds-sep"></div><div class="ds-group">');
      parts.push(
        `<label class="ds-field ds-lyric-field"><span class="ds-field-label">${esc(
          t('toolbar.lyrics'),
        )}</span><input class="ds-input" type="text" data-action="lyric" placeholder="${esc(
          t('toolbar.lyricPlaceholder'),
        )}" aria-label="${esc(t('toolbar.lyrics'))}" autocomplete="off" spellcheck="false"/></label>`,
      );
      parts.push('</div>');
      if (this.importEnabled) {
        parts.push('<div class="ds-sep"></div><div class="ds-group">');
        parts.push(
          `<button type="button" class="ds-btn" data-action="import" title="${esc(
            t('toolbar.importHint'),
          )}" aria-label="${esc(t('toolbar.importHint'))}">${ICONS.import}<span class="ds-btn-label">${esc(
            t('toolbar.import'),
          )}</span></button>`,
        );
        parts.push(
          '<input class="ds-file-input" type="file" data-action="import-file" accept=".json,.musicxml,.xml,.mid,.midi,application/json,application/vnd.recordare.musicxml+xml,audio/midi" tabindex="-1" aria-hidden="true"/>',
        );
        parts.push('</div>');
      }
    }

    parts.push('<div class="ds-spacer"></div><div class="ds-group">');
    if (this.exportEnabled) {
      parts.push(
        `<select class="ds-select ds-export-select" data-action="export" aria-label="${esc(
          t('toolbar.export'),
        )}" title="${esc(t('toolbar.export'))}">
        <option value="">${esc(t('toolbar.exportPlaceholder'))}</option>
        <option value="json">${esc(t('toolbar.exportJson'))}</option>
        <option value="musicxml">${esc(t('toolbar.exportMusicXml'))}</option>
        <option value="midi">${esc(t('toolbar.exportMidi'))}</option>
        <option value="svg">${esc(t('toolbar.exportSvg'))}</option>
        <option value="png">${esc(t('toolbar.exportPng'))}</option>
        <option value="pdf">${esc(t('toolbar.exportPdf'))}</option>
      </select>`,
      );
    }
    if (!readonly) {
      const inputMethod = this.inputMethodSetting;
      parts.push(
        this.fieldSelect(
          'input-method',
          t('toolbar.inputMethod'),
          `<option value="auto"${inputMethod === 'auto' ? ' selected' : ''}>${esc(t('toolbar.inputAuto'))}</option>
           <option value="jianpu"${inputMethod === 'jianpu' ? ' selected' : ''}>${esc(t('toolbar.inputJianpu'))}</option>
           <option value="staff"${inputMethod === 'staff' ? ' selected' : ''}>${esc(t('toolbar.inputStaff'))}</option>`,
        ),
      );
      const soundHint = this.inputSound ? t('toolbar.inputSoundOnHint') : t('toolbar.inputSoundOffHint');
      parts.push(
        `<button type="button" class="ds-btn" data-action="input-sound" aria-pressed="${this.inputSound}" title="${esc(
          soundHint,
        )}" aria-label="${esc(soundHint)}">${this.inputSound ? ICONS.sound : ICONS.muted}<span class="ds-btn-label">${esc(
          t('toolbar.inputSound'),
        )}</span></button>`,
      );
    }
    if (this.hasPlaybackExtensions()) {
      const performHint = this.performExtensions
        ? t('toolbar.performExtensionsOnHint')
        : t('toolbar.performExtensionsOffHint');
      parts.push(
        `<button type="button" class="ds-btn" data-action="perform-extensions" aria-pressed="${this.performExtensions}" title="${esc(
          performHint,
        )}" aria-label="${esc(performHint)}">${ICONS.perform}<span class="ds-btn-label">${esc(
          t('toolbar.performExtensions'),
        )}</span></button>`,
      );
    }
    parts.push(
      `<div class="ds-segmented" role="group" aria-label="${esc(t('toolbar.view'))}">
        <button type="button" class="ds-seg-btn" data-action="view-staff" aria-pressed="${this.view === 'staff'}">${esc(
          t('toolbar.viewStaff'),
        )}</button>
        <button type="button" class="ds-seg-btn" data-action="view-jianpu" aria-pressed="${this.view === 'jianpu'}">${esc(
          t('toolbar.viewJianpu'),
        )}</button>
      </div>`,
    );
    parts.push(
      `<div class="ds-zoom" role="group" aria-label="${esc(t('toolbar.zoom'))}">
        <button type="button" class="ds-btn ds-btn-icon" data-action="zoom-out" title="${esc(
          t('toolbar.zoomOut'),
        )}" aria-label="${esc(t('toolbar.zoomOut'))}"${
          this.zoom <= MIN_ZOOM + 1e-9 ? ' disabled' : ''
        }>${ICONS.zoomOut}</button>
        <select class="ds-select ds-zoom-select" data-action="zoom" aria-label="${esc(
          t('toolbar.zoom'),
        )}" title="${esc(t('toolbar.zoom'))}">${zoomOptions
          .map(
            (option) =>
              `<option value="${option}"${option === this.zoom ? ' selected' : ''}>${zoomToPercent(option)}%</option>`,
          )
          .join('')}</select>
        <button type="button" class="ds-btn ds-btn-icon" data-action="zoom-in" title="${esc(
          t('toolbar.zoomIn'),
        )}" aria-label="${esc(t('toolbar.zoomIn'))}"${this.zoom >= MAX_ZOOM - 1e-9 ? ' disabled' : ''}>${
          ICONS.zoomIn
        }</button>
      </div>`,
    );
    if (this.themeEnabled && this.themeSetting === 'auto') {
      const title = this.resolvedTheme === 'dark' ? t('switch.toLight') : t('switch.toDark');
      parts.push(
        `<button type="button" class="ds-btn ds-btn-icon" data-action="theme" title="${esc(title)}" aria-label="${esc(title)}">${
          this.resolvedTheme === 'dark' ? ICONS.sun : ICONS.moon
        }</button>`,
      );
    }
    if (this.languageEnabled && this.langSetting === 'auto') {
      const label = this.translator.lang === 'en' ? '中文' : 'EN';
      parts.push(
        `<button type="button" class="ds-btn" data-action="lang" title="${esc(t('switch.language'))}" aria-label="${esc(
          t('switch.language'),
        )}">${ICONS.globe}<span>${label}</span></button>`,
      );
    }
    parts.push('</div>');

    if (this.extensionToolbarActions.size > 0) {
      const entries = Array.from(this.extensionToolbarActions.entries()).sort(
        (a, b) => (a[1].action.order ?? 0) - (b[1].action.order ?? 0),
      );
      parts.push('<div class="ds-sep"></div><div class="ds-group ds-extension-actions">');
      for (const [key, { extension, action }] of entries) {
        const label = this.resolveExtensionText(extension.id, 'toolbar', action.label, action.id);
        const title = this.resolveExtensionText(extension.id, 'toolbar', action.title ?? action.label, label);
        parts.push(
          `<button type="button" class="ds-btn ds-extension-btn" data-action="ext:${esc(key)}" data-extension-action="${esc(
            key,
          )}" data-extension-id="${esc(extension.id)}" title="${esc(title)}" aria-label="${esc(title)}"${
            action.type === 'toggle'
              ? ` aria-pressed="${this.callExtensionFlag(extension.id, 'toolbar', action.pressed, false)}"`
              : ''
          }>${action.icon ?? ''}<span class="ds-btn-label">${esc(label)}</span></button>`,
        );
      }
      parts.push('</div>');
    }

    this.toolbarEl.innerHTML = parts.join('');
    this.scoreEl.setAttribute('aria-label', t('aria.score'));
    this.syncToolbar();
  }

  private fieldSelect(action: string, label: string, optionsHtml: string): string {
    return `<label class="ds-field"><span class="ds-field-label">${esc(label)}</span><select class="ds-select" data-action="${action}" aria-label="${esc(
      label,
    )}" title="${esc(label)}">${optionsHtml}</select></label>`;
  }

  private iconButton(action: string, label: string, icon: string): string {
    return `<button type="button" class="ds-btn ds-btn-icon" data-action="${action}" title="${esc(label)}" aria-label="${esc(label)}">${icon}</button>`;
  }

  private syncToolbar(): void {
    if (!this.toolbarEl) return;
    const t = this.translator.t;
    const notes = this.notes();
    const activeIndex = this.cursor > 0 ? this.cursor - 1 : -1;
    const activeNote = activeIndex >= 0 ? notes[activeIndex] : undefined;

    const q = <T extends Element>(selector: string): T | null => this.toolbarEl.querySelector(selector) as T | null;

    const playBtn = q<HTMLButtonElement>('[data-action="play"]');
    if (playBtn) {
      const iconSpan = playBtn.querySelector('[data-icon="play"]');
      const labelSpan = playBtn.querySelector('[data-label="play"]');
      if (iconSpan) iconSpan.innerHTML = this.isPlaying ? ICONS.pause : ICONS.play;
      if (labelSpan) labelSpan.textContent = this.isPlaying ? t('toolbar.pause') : t('toolbar.play');
      playBtn.title = t('aria.playPause');
      playBtn.setAttribute('aria-label', t('aria.playPause'));
      playBtn.disabled = notes.length === 0;
    }

    const stopBtn = q<HTMLButtonElement>('[data-action="stop"]');
    if (stopBtn) stopBtn.disabled = notes.length === 0 && !this.isPlaying;

    const loopBtn = q<HTMLButtonElement>('[data-action="loop"]');
    if (loopBtn) {
      loopBtn.setAttribute('aria-pressed', String(this.isLoopActive()));
      loopBtn.title = t('toolbar.loop');
      loopBtn.disabled = (notes.length === 0 && !this.selection) || !!this.selection?.indices;
    }

    const rateSelect = q<HTMLSelectElement>('[data-action="rate"]');
    if (rateSelect) {
      const stringRate = String(this.rate);
      if (!Array.from(rateSelect.options).some((option) => option.value === stringRate)) {
        const option = document.createElement('option');
        option.value = stringRate;
        option.textContent = `${formatRate(this.rate)}×`;
        rateSelect.appendChild(option);
      }
      rateSelect.value = stringRate;
    }

    if (!this.readonlyMode) {
      const keySelect = q<HTMLSelectElement>('[data-action="key"]');
      if (keySelect) keySelect.value = String(normalizeKey(this.score.key));

      const timeSelect = q<HTMLSelectElement>('[data-action="time"]');
      if (timeSelect) {
        const value = `${this.score.timeSignature[0]}/${this.score.timeSignature[1]}`;
        if (!Array.from(timeSelect.options).some((option) => option.value === value)) {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = value;
          timeSelect.appendChild(option);
        }
        timeSelect.value = value;
      }

      const tempoInput = q<HTMLInputElement>('[data-action="tempo"]');
      if (tempoInput && !this.isElementFocused(tempoInput)) tempoInput.value = String(this.score.tempo);

      const titleInput = q<HTMLInputElement>('[data-action="title"]');
      if (titleInput && !this.isElementFocused(titleInput)) titleInput.value = this.score.title ?? '';
      const composerInput = q<HTMLInputElement>('[data-action="composer"]');
      if (composerInput && !this.isElementFocused(composerInput)) composerInput.value = this.score.composer ?? '';

      const durationSelect = q<HTMLSelectElement>('[data-action="duration"]');
      if (durationSelect) durationSelect.value = String(this.inputDuration);

      const inputMethodSelect = q<HTMLSelectElement>('[data-action="input-method"]');
      if (inputMethodSelect) inputMethodSelect.value = this.inputMethodSetting;

      const inputSoundBtn = q<HTMLButtonElement>('[data-action="input-sound"]');
      if (inputSoundBtn) {
        inputSoundBtn.setAttribute('aria-pressed', String(this.inputSound));
        const soundHint = this.inputSound ? t('toolbar.inputSoundOnHint') : t('toolbar.inputSoundOffHint');
        inputSoundBtn.title = soundHint;
        inputSoundBtn.setAttribute('aria-label', soundHint);
        inputSoundBtn.innerHTML = `${this.inputSound ? ICONS.sound : ICONS.muted}<span class="ds-btn-label">${esc(
          t('toolbar.inputSound'),
        )}</span>`;
      }

      const dotBtn = q<HTMLButtonElement>('[data-action="dot"]');
      if (dotBtn) {
        const pressed = activeNote ? isDottedDuration(activeNote.duration) : this.inputDot;
        dotBtn.setAttribute('aria-pressed', String(pressed));
      }

      const tieBtn = q<HTMLButtonElement>('[data-action="tie"]');
      if (tieBtn) {
        tieBtn.setAttribute('aria-pressed', String(!!activeNote?.tie));
        tieBtn.disabled = !activeNote || activeNote.pitch === REST;
      }

      const sharpBtn = q<HTMLButtonElement>('[data-action="sharp"]');
      if (sharpBtn) {
        const activeInfo =
          activeNote && activeNote.pitch !== REST ? degreeFromPitch(activeNote.pitch, this.score.key) : null;
        const isSharp = activeInfo?.accidental === '#';
        sharpBtn.setAttribute('aria-pressed', String(isSharp));
        sharpBtn.disabled = !activeNote || activeNote.pitch === REST;
        const sharpLabel = isSharp ? t('toolbar.sharpRemoveHint') : t('toolbar.sharpHint');
        sharpBtn.title = sharpLabel;
        sharpBtn.setAttribute('aria-label', sharpLabel);
      }

      const graceBtn = q<HTMLButtonElement>('[data-action="grace"]');
      if (graceBtn) {
        graceBtn.setAttribute('aria-pressed', String(!!activeNote?.grace));
        graceBtn.disabled = !activeNote || activeNote.pitch === REST;
        const graceLabel = activeNote?.grace ? t('toolbar.graceRemoveHint') : t('toolbar.graceHint');
        graceBtn.title = graceLabel;
        graceBtn.setAttribute('aria-label', graceLabel);
      }
      const graceDegreeSelect = q<HTMLSelectElement>('[data-action="grace-degree"]');
      if (graceDegreeSelect) {
        const activeGraceInfo = activeNote?.grace ? degreeFromPitch(activeNote.grace.pitch, this.score.key) : null;
        if (activeGraceInfo) this.inputGraceDegree = activeGraceInfo.degree;
        graceDegreeSelect.value = activeGraceInfo ? String(activeGraceInfo.degree) : '0';
        graceDegreeSelect.disabled = !activeNote || activeNote.pitch === REST;
      }

      const octaveDisabled = !activeNote || activeNote.pitch === REST;
      const octaveDownBtn = q<HTMLButtonElement>('[data-action="octave-down"]');
      if (octaveDownBtn) octaveDownBtn.disabled = octaveDisabled;
      const octaveUpBtn = q<HTMLButtonElement>('[data-action="octave-up"]');
      if (octaveUpBtn) octaveUpBtn.disabled = octaveDisabled;

      const undoBtn = q<HTMLButtonElement>('[data-action="undo"]');
      if (undoBtn) undoBtn.disabled = !this.history.canUndo();
      const redoBtn = q<HTMLButtonElement>('[data-action="redo"]');
      if (redoBtn) redoBtn.disabled = !this.history.canRedo();
      const copyBtn = q<HTMLButtonElement>('[data-action="copy"]');
      if (copyBtn) copyBtn.disabled = !this.selection && !activeNote;
      const pasteBtn = q<HTMLButtonElement>('[data-action="paste"]');
      if (pasteBtn) pasteBtn.disabled = this.clipboard.length === 0;
      const deleteBtn = q<HTMLButtonElement>('[data-action="delete"]');
      if (deleteBtn) deleteBtn.disabled = !this.selection && !activeNote;

      const lyricInput = q<HTMLInputElement>('[data-action="lyric"]');
      if (lyricInput) {
        lyricInput.disabled = !activeNote;
        if (!this.isElementFocused(lyricInput)) lyricInput.value = activeNote?.lyric ?? '';
      }
    }

    const inputMethod = this.getInputMethod();
    this.root.setAttribute('data-input-method', inputMethod);
    const jianpuBtn = q<HTMLButtonElement>('[data-action="view-jianpu"]');
    if (jianpuBtn) jianpuBtn.setAttribute('aria-pressed', String(this.view === 'jianpu'));
    const staffBtn = q<HTMLButtonElement>('[data-action="view-staff"]');
    if (staffBtn) staffBtn.setAttribute('aria-pressed', String(this.view === 'staff'));

    const performBtn = q<HTMLButtonElement>('[data-action="perform-extensions"]');
    if (performBtn) {
      performBtn.setAttribute('aria-pressed', String(this.performExtensions));
      const performHint = this.performExtensions
        ? t('toolbar.performExtensionsOnHint')
        : t('toolbar.performExtensionsOffHint');
      performBtn.title = performHint;
      performBtn.setAttribute('aria-label', performHint);
      performBtn.innerHTML = `${ICONS.perform}<span class="ds-btn-label">${esc(t('toolbar.performExtensions'))}</span>`;
    }

    const zoomSelect = q<HTMLSelectElement>('[data-action="zoom"]');
    if (zoomSelect) {
      const stringZoom = String(this.zoom);
      if (!Array.from(zoomSelect.options).some((option) => option.value === stringZoom)) {
        const option = document.createElement('option');
        option.value = stringZoom;
        option.textContent = `${zoomToPercent(this.zoom)}%`;
        zoomSelect.appendChild(option);
        Array.from(zoomSelect.options)
          .sort((a, b) => Number(a.value) - Number(b.value))
          .forEach((item) => zoomSelect.appendChild(item));
      }
      zoomSelect.value = stringZoom;
      zoomSelect.title = t('toolbar.zoom');
      zoomSelect.setAttribute('aria-label', t('toolbar.zoom'));
    }
    const zoomOutBtn = q<HTMLButtonElement>('[data-action="zoom-out"]');
    if (zoomOutBtn) {
      zoomOutBtn.disabled = this.zoom <= MIN_ZOOM + 1e-9;
      zoomOutBtn.title = t('toolbar.zoomOut');
      zoomOutBtn.setAttribute('aria-label', t('toolbar.zoomOut'));
    }
    const zoomInBtn = q<HTMLButtonElement>('[data-action="zoom-in"]');
    if (zoomInBtn) {
      zoomInBtn.disabled = this.zoom >= MAX_ZOOM - 1e-9;
      zoomInBtn.title = t('toolbar.zoomIn');
      zoomInBtn.setAttribute('aria-label', t('toolbar.zoomIn'));
    }

    const themeBtn = q<HTMLButtonElement>('[data-action="theme"]');
    if (themeBtn) {
      const title = this.resolvedTheme === 'dark' ? t('switch.toLight') : t('switch.toDark');
      themeBtn.innerHTML = this.resolvedTheme === 'dark' ? ICONS.sun : ICONS.moon;
      themeBtn.title = title;
      themeBtn.setAttribute('aria-label', title);
    }

    const langBtn = q<HTMLButtonElement>('[data-action="lang"]');
    if (langBtn) {
      const span = langBtn.querySelector('span');
      if (span) span.textContent = this.translator.lang === 'en' ? '中文' : 'EN';
      langBtn.title = t('switch.language');
      langBtn.setAttribute('aria-label', t('switch.language'));
    }

    this.hintsMainEl.textContent = this.readonlyMode
      ? t('hints.readonly')
      : t(inputMethod === 'staff' ? 'hints.editStaff' : 'hints.edit');
    if (this.selection && !this.selection.indices && this.loopEnabled) {
      this.hintsMetaEl.textContent = t('status.loop', {
        start: this.selection.start + 1,
        end: this.selection.end,
      });
      this.hintsMetaEl.setAttribute('data-active', 'true');
    } else if (this.selection) {
      this.hintsMetaEl.textContent = t('status.selection', {
        count: selectionIndices(this.selection).length,
      });
      this.hintsMetaEl.setAttribute('data-active', 'false');
    } else {
      this.hintsMetaEl.textContent = t('status.ready');
      this.hintsMetaEl.setAttribute('data-active', 'false');
    }
    this.syncExtensionToolbar();
    this.updateExtensionPanels();
  }

  private isElementFocused(el: Element): boolean {
    const rootNode = this.root.getRootNode() as Document | ShadowRoot;
    return rootNode.activeElement === el || document.activeElement === el;
  }

  private getWidth(): number {
    let measured = 0;
    const wrap = this.scoreEl?.parentElement as HTMLElement | null;
    if (wrap && wrap.clientWidth > 0) {
      const style = typeof getComputedStyle === 'function' ? getComputedStyle(wrap) : null;
      const padX = style ? (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0) : 0;
      measured = wrap.clientWidth - padX;
    }
    if (!measured) measured = this.scoreEl?.clientWidth || this.root?.clientWidth || this.config.width || 860;
    return Math.max(300, Math.round(measured - 2));
  }

  private applyScoreZoom(): void {
    if (!this.scoreEl) return;
    const scaledWidth = Math.max(1, Math.round(this.lastRenderWidth * this.zoom));
    this.scoreEl.style.width = `${scaledWidth}px`;
    this.scoreEl.setAttribute('data-zoom', String(zoomToPercent(this.zoom)));
    this.root?.setAttribute('data-zoom', String(zoomToPercent(this.zoom)));
  }

  private getRenderExtensions(): RenderExtension[] {
    return this.activeExtensions
      .filter((extension) => typeof extension.render === 'function')
      .map((extension) => ({
        id: extension.id,
        render: (context) => {
          try {
            return extension.render!(context);
          } catch (error) {
            this.emitExtensionError(extension.id, 'render', error);
            return '';
          }
        },
      }));
  }

  private renderScore(): void {
    const notes = this.notes();
    if (this.cursor > notes.length) this.cursor = notes.length;
    const width = this.getWidth();
    this.lastRenderWidth = width;
    const extensionLayers = this.getRenderExtensions();
    const svg = renderScore(this.score, {
      view: this.view,
      width,
      cursor: this.readonlyMode ? null : this.cursor,
      activeNote: this.readonlyMode ? null : this.cursor > 0 ? this.cursor - 1 : null,
      selection: this.selection,
      showTitle: true,
      watermark: this.currentWatermark(),
      extensions: extensionLayers.length > 0 ? extensionLayers : undefined,
    });
    this.scoreEl.innerHTML = svg;
    this.applyScoreZoom();
    this.updatePlayingHighlight();
  }

  private activePlayingIndex(): number | null {
    if (this.externalPlayingIndex !== null) return this.externalPlayingIndex;
    return this.isPlaying && this.playingIndex !== null && this.playingIndex >= 0 ? this.playingIndex : null;
  }

  private clearExternalPlayhead(): void {
    const had = this.externalPlayingIndex !== null;
    this.externalPlayingIndex = null;
    if (had) {
      this.updatePlayingHighlight();
      this.emit('playhead', null);
    }
  }

  private updatePlayingHighlight(): void {
    if (!this.scoreEl) return;
    this.scoreEl.querySelectorAll('.ds-note-group.is-playing').forEach((el) => el.classList.remove('is-playing'));
    const activeIndex = this.activePlayingIndex();
    if (activeIndex !== null) {
      const el = this.scoreEl.querySelector(`[data-note-index="${activeIndex}"]`);
      if (el) el.classList.add('is-playing');
      if (this.lastScrolledNoteIndex !== activeIndex) {
        this.lastScrolledNoteIndex = activeIndex;
        if (this.followPlayback) this.scrollToNote(activeIndex);
      }
    } else {
      this.lastScrolledNoteIndex = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Player wiring
  // ---------------------------------------------------------------------------

  private bindPlayer(): void {
    this.player.on('stateChange', (playing) => {
      this.isPlaying = playing;
      if (!playing) {
        this.playingIndex = null;
        this.updatePlayingHighlight();
      }
      this.syncToolbar();
      this.emit('playStateChange', playing);
    });
    this.player.on('play', () => {
      this.emit('play');
    });
    this.player.on('pause', () => {
      this.emit('pause');
      this.emit('playhead', null);
    });
    this.player.on('stop', () => {
      this.emit('stop');
      this.emit('playhead', null);
    });
    this.player.on('end', () => {
      this.emit('end');
      this.emit('playhead', null);
    });
    this.player.on('loop', (iteration) => this.emit('loop', iteration));
    this.player.on('cursor', (index) => {
      if (!this.isPlaying) {
        this.playingIndex = null;
        this.updatePlayingHighlight();
        return;
      }
      this.playingIndex = index;
      this.updatePlayingHighlight();
      this.emit('playhead', index);
    });
  }

  private syncPlayerLoop(): void {
    if (this.loopEnabled && this.selection && !this.selection.indices && this.selection.end > this.selection.start) {
      this.player.setLoop({ start: this.selection.start, end: this.selection.end });
    } else {
      this.player.setLoop(null);
    }
  }

  // ---------------------------------------------------------------------------
  // Extensions
  // ---------------------------------------------------------------------------

  /** Attach an extension at runtime; returns an uninstall function. */
  registerExtension(extension: EditorExtension): () => void {
    if (this.destroyed) throw new Error('Editor has been destroyed');
    this.activateExtension(extension);
    if (!this.extensionApis.has(extension.id)) return () => undefined;
    this.syncPlaybackTransformers();
    if (this.ready) {
      this.renderToolbar();
      this.renderScore();
    }
    return () => {
      this.unregisterExtension(extension.id);
    };
  }

  /** Detach an extension by id; returns true when an extension was removed. */
  unregisterExtension(extensionId: string): boolean {
    if (!this.extensionApis.has(extensionId)) return false;
    this.cleanupExtensionRegistrations(extensionId);
    const index = this.activeExtensions.findIndex((extension) => extension.id === extensionId);
    if (index >= 0) this.activeExtensions.splice(index, 1);
    this.extensionApis.delete(extensionId);
    this.syncPlaybackTransformers();
    if (this.ready && !this.destroyed) {
      this.renderToolbar();
      this.renderScore();
    }
    return true;
  }

  /** Active extension namespace ids in registration order. */
  getExtensions(): string[] {
    return this.activeExtensions.map((extension) => extension.id);
  }

  private activateConfiguredExtensions(extensions: EditorExtension[] | undefined): void {
    if (!extensions) return;
    for (const extension of extensions) this.activateExtension(extension);
  }

  private activateExtension(extension: EditorExtension): void {
    if (!extension || typeof extension.id !== 'string' || !isValidExtensionNamespace(extension.id)) {
      throw new Error(`Invalid extension id "${String(extension?.id)}"`);
    }
    if (this.extensionApis.has(extension.id)) {
      throw new Error(`Duplicate extension id "${extension.id}"`);
    }
    const api = this.createExtensionApi(extension);
    this.activeExtensions.push(extension);
    this.extensionApis.set(extension.id, api);
    try {
      const cleanup = extension.activate(api);
      if (typeof cleanup === 'function') this.trackExtensionDisposable(extension.id, cleanup);
    } catch (error) {
      this.emitExtensionError(extension.id, 'activate', error);
      this.cleanupExtensionRegistrations(extension.id);
      this.extensionApis.delete(extension.id);
      const index = this.activeExtensions.findIndex((item) => item.id === extension.id);
      if (index >= 0) this.activeExtensions.splice(index, 1);
    }
    this.syncPlaybackTransformers();
  }

  private hasPlaybackExtensions(): boolean {
    return this.activeExtensions.some((extension) => typeof extension.playback === 'function');
  }

  private activePlaybackTransformers(): PlaybackTransformer[] {
    return this.activeExtensions
      .filter((extension) => typeof extension.playback === 'function')
      .map((extension) => ({
        id: extension.id,
        transform: (events: PlaybackEvent[], context: PlaybackContext) => {
          try {
            return extension.playback!(events, context);
          } catch (error) {
            this.emitExtensionError(extension.id, 'playback', error);
            return events;
          }
        },
      }));
  }

  private playbackTransformers(): PlaybackTransformer[] {
    return this.performExtensions ? this.activePlaybackTransformers() : [];
  }

  private syncPlaybackTransformers(): void {
    if (!this.player) return;
    this.player.setPlaybackTransformers(this.playbackTransformers());
  }

  private cleanupExtensionRegistrations(extensionId: string): void {
    const owned = Array.from(this.extensionOwnedDisposers.get(extensionId) ?? []);
    this.extensionOwnedDisposers.delete(extensionId);
    for (const cleanup of owned) {
      try {
        cleanup();
      } catch {
        /* each disposer isolates its own errors */
      }
    }
    for (const [key, entry] of Array.from(this.extensionToolbarActions)) {
      if (entry.extension.id === extensionId) this.extensionToolbarActions.delete(key);
    }
    for (const [key, entry] of Array.from(this.extensionPanels)) {
      if (entry.extension.id === extensionId) {
        entry.element.remove();
        this.extensionPanels.delete(key);
      }
    }
  }

  private disposeExtensions(): void {
    for (const cleanup of Array.from(this.extensionDisposables)) {
      try {
        cleanup();
      } catch {
        /* each disposer isolates its own errors */
      }
    }
    this.extensionDisposables.clear();
    this.extensionOwnedDisposers.clear();
    this.extensionPanels.clear();
    this.extensionToolbarActions.clear();
    this.extensionApis.clear();
    this.activeExtensions.length = 0;
  }

  private createExtensionApi(extension: EditorExtension): EditorExtensionApi {
    const extensionId = extension.id;
    return {
      editor: this,
      extensionId,
      executeCommand: (command) => {
        if (this.readonlyMode) return;
        this.runCommand(command);
      },
      updateScore: (label, update) => this.applyExtensionScoreUpdate(extensionId, label, update),
      registerToolbarAction: (action) => this.registerExtensionToolbarAction(extension, action),
      registerPanel: (panel) => this.registerExtensionPanel(extension, panel),
      addStyles: (css) => this.addExtensionStyles(extension, css),
      getScore: () => this.getScore(),
      getView: () => this.view,
      getSelection: () => this.getSelection(),
      getActiveNoteIndex: () => (this.readonlyMode || this.cursor <= 0 ? null : this.cursor - 1),
      translate: (key, params) => this.translator.t(key, params),
      refresh: () => {
        this.renderScore();
        this.syncToolbar();
      },
      onDispose: (cleanup) => this.trackExtensionDisposable(extensionId, cleanup),
    };
  }

  private trackExtensionDisposable(extensionId: string, cleanup: () => void): () => void {
    const run = (): void => {
      if (!this.extensionDisposables.delete(run)) return;
      const owned = this.extensionOwnedDisposers.get(extensionId);
      owned?.delete(run);
      if (owned && owned.size === 0) this.extensionOwnedDisposers.delete(extensionId);
      try {
        cleanup();
      } catch (error) {
        this.emitExtensionError(extensionId, 'dispose', error);
      }
    };
    this.extensionDisposables.add(run);
    let owned = this.extensionOwnedDisposers.get(extensionId);
    if (!owned) {
      owned = new Set();
      this.extensionOwnedDisposers.set(extensionId, owned);
    }
    owned.add(run);
    return run;
  }

  private registerExtensionToolbarAction(extension: EditorExtension, action: ExtensionToolbarAction): () => void {
    const key = `${extension.id}:${action.id}`;
    if (this.extensionToolbarActions.has(key)) {
      throw new Error(`Duplicate extension toolbar action "${key}"`);
    }
    this.extensionToolbarActions.set(key, { extension, action });
    if (this.ready && this.root) this.renderToolbar();
    return this.trackExtensionDisposable(extension.id, () => {
      this.extensionToolbarActions.delete(key);
      if (this.ready && this.root && !this.destroyed) this.renderToolbar();
    });
  }

  private registerExtensionPanel(extension: EditorExtension, panel: ExtensionPanel): () => void {
    const key = `${extension.id}:${panel.id}`;
    if (this.extensionPanels.has(key)) {
      throw new Error(`Duplicate extension panel "${key}"`);
    }
    const element = document.createElement('div');
    element.className = 'ds-extension-panel';
    element.setAttribute('data-extension-id', extension.id);
    element.setAttribute('data-extension-panel', panel.id);
    this.extensionPanelsEl.appendChild(element);
    const api = this.extensionApis.get(extension.id) ?? this.createExtensionApi(extension);
    try {
      const cleanup = panel.mount(element, api);
      if (typeof cleanup === 'function') this.trackExtensionDisposable(extension.id, cleanup);
    } catch (error) {
      this.emitExtensionError(extension.id, 'panel', error);
    }
    this.extensionPanels.set(key, { extension, panel, element });
    return this.trackExtensionDisposable(extension.id, () => {
      this.extensionPanels.delete(key);
      element.remove();
    });
  }

  private addExtensionStyles(extension: EditorExtension, css: string): () => void {
    const style = document.createElement('style');
    style.setAttribute('data-extension-style', extension.id);
    style.textContent = css;
    const parent = this.shadowRoot ?? document.head;
    parent.appendChild(style);
    return this.trackExtensionDisposable(extension.id, () => style.remove());
  }

  private applyExtensionScoreUpdate(extensionId: string, label: string, update: (draft: Score) => void | Score): void {
    if (this.readonlyMode) return;
    const before = cloneScore(this.score);
    const draft = cloneScore(this.score);
    let result: void | Score;
    try {
      result = update(draft);
    } catch (error) {
      this.emitExtensionError(extensionId, 'update', error);
      return;
    }
    const after = cloneScore(result ?? draft);
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    const command: Command = {
      label,
      do: (score) => assignScore(score, after),
      undo: (score) => assignScore(score, before),
    };
    this.runCommand(command);
  }

  private resolveExtensionText(
    extensionId: string,
    phase: 'toolbar' | 'panel',
    value: string | (() => string) | undefined,
    fallback = '',
  ): string {
    if (typeof value === 'string') return value;
    if (typeof value !== 'function') return fallback;
    try {
      return String(value());
    } catch (error) {
      this.emitExtensionError(extensionId, phase, error);
      return fallback;
    }
  }

  private callExtensionFlag(
    extensionId: string,
    phase: 'toolbar' | 'panel',
    callback: (() => boolean) | undefined,
    fallback = false,
  ): boolean {
    if (!callback) return fallback;
    try {
      return !!callback();
    } catch (error) {
      this.emitExtensionError(extensionId, phase, error);
      return fallback;
    }
  }

  private syncExtensionToolbar(): void {
    if (!this.toolbarEl) return;
    const buttons = Array.from(this.toolbarEl.querySelectorAll<HTMLButtonElement>('[data-extension-action]'));
    for (const button of buttons) {
      const key = button.getAttribute('data-extension-action');
      const entry = key ? this.extensionToolbarActions.get(key) : undefined;
      if (!entry) continue;
      const { extension, action } = entry;
      const label = this.resolveExtensionText(extension.id, 'toolbar', action.label, action.id);
      const title = this.resolveExtensionText(extension.id, 'toolbar', action.title ?? action.label, label);
      const labelEl = button.querySelector('.ds-btn-label');
      if (labelEl) labelEl.textContent = label;
      button.title = title;
      button.setAttribute('aria-label', title);
      if (action.type === 'toggle') {
        button.setAttribute('aria-pressed', String(this.callExtensionFlag(extension.id, 'toolbar', action.pressed)));
      }
      const hidden = this.callExtensionFlag(extension.id, 'toolbar', action.hidden);
      const disabled = this.callExtensionFlag(extension.id, 'toolbar', action.disabled);
      button.hidden = hidden;
      button.style.display = hidden ? 'none' : '';
      button.disabled = disabled;
    }
  }

  private updateExtensionPanels(): void {
    for (const { extension, panel } of this.extensionPanels.values()) {
      if (!panel.update) continue;
      const api = this.extensionApis.get(extension.id);
      if (!api) continue;
      try {
        panel.update(api);
      } catch (error) {
        this.emitExtensionError(extension.id, 'panel', error);
      }
    }
  }

  private emitExtensionError(extensionId: string, phase: ExtensionErrorDetail['phase'], error: unknown): void {
    this.emit('extensionError', { extensionId, phase, error });
  }

  // ---------------------------------------------------------------------------
  // Editing operations
  // ---------------------------------------------------------------------------

  private notes(): Note[] {
    return this.score.tracks[0]?.notes ?? [];
  }

  private activeNote(): Note | undefined {
    if (this.cursor <= 0) return undefined;
    return this.notes()[this.cursor - 1];
  }

  private adoptOctaveFromActive(): void {
    const note = this.activeNote();
    if (!note || note.pitch === REST) return;
    const info = degreeFromPitch(note.pitch, this.score.key);
    if (info) this.inputOctave = info.octave;
    this.inputStaffOctave = clamp(Math.floor(note.pitch / 12) - 1, -1, 9);
  }

  private resetSelection(emit = true): void {
    const hadSelection = !!this.selection;
    const hadLoop = this.loopEnabled;
    this.selection = null;
    this.selectionAnchor = null;
    this.loopEnabled = false;
    if (emit && hadSelection) this.emit('selectionChange', null);
    if (emit && (hadLoop || hadSelection)) this.emit('loopChange', null);
  }

  private announce(text: string): void {
    if (this.liveEl) this.liveEl.textContent = text;
  }

  private afterEdit(): void {
    const notes = this.notes();
    this.cursor = clamp(this.cursor, 0, notes.length);
    if (this.selection) {
      this.selection = clampSelection(this.selection, notes.length);
      if (!this.selection || this.selection.indices) this.loopEnabled = false;
    } else {
      this.loopEnabled = false;
    }

    if (this.player.isPlaying()) this.player.pause();
    this.playingIndex = null;
    this.isPlaying = this.player.isPlaying();
    this.player.setScore(this.score, 0);
    this.syncPlayerLoop();
    this.adoptOctaveFromActive();
    this.renderScore();
    this.syncToolbar();
    this.emit('change', cloneScore(this.score));
    this.emit('cursorChange', this.cursor);
  }

  private runCommand(command: Command): void {
    this.history.execute(this.score, command);
    this.afterEdit();
  }

  private runUpdateNote(index: number, before: Note, after: Note, label: string, coalesceKey?: string): void {
    if (sameNote(before, after)) return;
    const command = new UpdateNoteCommand(0, index, before, after, label, coalesceKey);
    this.runCommand(command);
  }

  private updateActiveNote(update: (note: Note) => Note | null, label: string, coalesceKey?: string): void {
    if (this.readonlyMode) return;
    const index = this.cursor - 1;
    const notes = this.notes();
    const before = notes[index];
    if (!before) return;
    const cloned = cloneNote(before);
    const after = update(cloned);
    if (!after) return;
    this.runUpdateNote(index, before, after, label, coalesceKey);
  }

  private insertDegree(degree: number): void {
    if (this.readonlyMode) return;
    const duration = normalizeDuration(this.inputDuration * (this.inputDot ? 1.5 : 1));
    const pitch = normalizePitch(pitchFromDegree(degree, this.inputOctave, this.score.key));
    const note = createNote(pitch, duration);
    this.insertNoteAtCursor(note, 'Insert note');
    this.previewPitch(note.pitch);
  }

  private insertStaffNote(letter: string): void {
    if (this.readonlyMode) return;
    const semitone = STAFF_INPUT_SEMITONES[letter];
    if (semitone === undefined) return;
    const duration = normalizeDuration(this.inputDuration * (this.inputDot ? 1.5 : 1));
    const pitch = normalizePitch(12 * (this.inputStaffOctave + 1) + semitone);
    const note = createNote(pitch, duration);
    this.insertNoteAtCursor(note, 'Insert note');
    this.previewPitch(note.pitch);
  }

  private previewPitch(pitch: number): void {
    if (!this.inputSound || pitch === REST) return;
    const seconds = clamp((60 / Math.max(1, this.score.tempo)) * Math.min(this.inputDuration, 1), 0.12, 0.45);
    try {
      this.player.previewNote(pitch, seconds);
    } catch {
      /* audio may be unavailable */
    }
  }

  private insertRest(): void {
    if (this.readonlyMode) return;
    const duration = normalizeDuration(this.inputDuration * (this.inputDot ? 1.5 : 1));
    this.insertNoteAtCursor(createRest(duration), 'Insert rest');
  }

  private insertNoteAtCursor(note: Note, label: string): void {
    this.resetSelection();
    const insertIndex = clamp(this.cursor, 0, this.notes().length);
    this.cursor = insertIndex + 1;
    this.selectionAnchor = insertIndex;
    this.inputDot = false;
    this.runCommand(new InsertNoteCommand(0, insertIndex, note, label));
  }

  private moveCursor(delta: number): void {
    const notes = this.notes();
    this.cursor = clamp(this.cursor + delta, 0, notes.length);
    this.selectionAnchor = this.cursor > 0 ? this.cursor - 1 : null;
    this.adoptOctaveFromActive();
    this.renderScore();
    this.syncToolbar();
    this.emit('cursorChange', this.cursor);
  }

  private changeOctave(delta: number): void {
    if (this.readonlyMode) return;
    if (this.cursor <= 0) {
      if (this.getInputMethod() === 'staff') {
        this.inputStaffOctave = clamp(this.inputStaffOctave + delta, -1, 9);
      } else {
        this.inputOctave = clamp(this.inputOctave + delta, -3, 3);
      }
      this.syncToolbar();
      return;
    }
    const beforePitch = this.activeNote()?.pitch;
    this.updateActiveNote(
      (note) => {
        if (note.pitch === REST) return null;
        const nextPitch = clamp(note.pitch + delta * 12, 0, 127);
        if (nextPitch === note.pitch) return null;
        note.pitch = nextPitch;
        if (note.spelling) {
          note.spelling.octave = clamp(note.spelling.octave + delta, -4, 4);
        }
        return note;
      },
      'Change octave',
      `octave:0:${this.cursor - 1}`,
    );
    const afterPitch = this.activeNote()?.pitch;
    if (afterPitch !== undefined && afterPitch !== beforePitch) this.previewPitch(afterPitch);
  }

  private toggleDotAction(): void {
    if (this.readonlyMode) return;
    if (this.cursor <= 0) {
      this.inputDot = !this.inputDot;
      this.syncToolbar();
      return;
    }
    this.updateActiveNote(
      (note) => {
        note.duration = toggleDot(note.duration);
        return note;
      },
      'Toggle dot',
      `dot:0:${this.cursor - 1}`,
    );
  }

  private toggleTie(): void {
    if (this.readonlyMode) return;
    this.updateActiveNote((note) => {
      if (note.pitch === REST) return null;
      if (note.tie) delete note.tie;
      else note.tie = true;
      return note;
    }, 'Toggle tie');
  }

  private toggleSharp(): void {
    if (this.readonlyMode) return;
    const beforePitch = this.activeNote()?.pitch;
    this.updateActiveNote((note) => {
      if (note.pitch === REST) return null;
      const info = degreeFromPitch(note.pitch, this.score.key);
      const isSharp = info?.accidental === '#';
      const nextPitch = isSharp ? note.pitch - 1 : note.pitch + 1;
      if (nextPitch < 0 || nextPitch > 127 || nextPitch === note.pitch) return null;
      note.pitch = nextPitch;
      if (note.spelling) delete note.spelling;
      return note;
    }, 'Toggle sharp');
    const afterPitch = this.activeNote()?.pitch;
    if (afterPitch !== undefined && afterPitch !== beforePitch) this.previewPitch(afterPitch);
  }

  private toggleGrace(): void {
    if (this.readonlyMode || this.cursor <= 0) return;
    const index = this.cursor - 1;
    const note = this.notes()[index];
    if (!note || note.pitch === REST) return;
    if (note.grace) {
      this.runCommand(new SetGraceCommand(0, index, null, 'Remove grace note'));
      return;
    }
    const gracePitch = pitchFromDegree(this.inputGraceDegree, 0, this.score.key);
    this.runCommand(new SetGraceCommand(0, index, { pitch: gracePitch }, 'Add grace note'));
  }

  private setGraceDegree(degree: number): void {
    if (this.readonlyMode || this.cursor <= 0) return;
    const index = this.cursor - 1;
    const note = this.notes()[index];
    if (!note || note.pitch === REST) return;
    if (!Number.isFinite(degree) || degree <= 0) {
      if (note.grace) this.runCommand(new SetGraceCommand(0, index, null, 'Remove grace note'));
      return;
    }
    const normalized = clamp(Math.round(degree), 1, 7);
    this.inputGraceDegree = normalized;
    const gracePitch = pitchFromDegree(normalized, 0, this.score.key);
    if (note.grace?.pitch === gracePitch && note.grace.duration === undefined) return;
    this.runCommand(new SetGraceCommand(0, index, { pitch: gracePitch }, 'Set grace note'));
  }

  private deleteBackward(): void {
    if (this.readonlyMode) return;
    if (this.selection) {
      this.deleteSelection();
      return;
    }
    if (this.cursor <= 0) return;
    const index = this.cursor - 1;
    if (index >= this.notes().length) return;
    this.cursor = index;
    this.runCommand(new RemoveNoteCommand(0, index, 'Delete note'));
  }

  private deleteForward(): void {
    if (this.readonlyMode) return;
    if (this.selection) {
      this.deleteSelection();
      return;
    }
    if (this.cursor >= this.notes().length) return;
    this.runCommand(new RemoveNoteCommand(0, this.cursor, 'Delete note'));
  }

  private deleteSelection(): void {
    if (this.readonlyMode) return;
    const sel = this.selection;
    if (!sel) return;
    const indices = selectionIndices(sel);
    this.cursor = sel.start;
    this.resetSelection();
    if (sel.indices) {
      this.runCommand(new RemoveIndicesCommand(0, indices, 'Delete selection'));
    } else {
      this.runCommand(new RemoveRangeCommand(0, sel.start, sel.end, 'Delete selection'));
    }
  }

  private copySelectionOrNote(): void {
    if (this.readonlyMode) return;
    const notes = this.notes();
    let copied: Note[] = [];
    if (this.selection) {
      copied = selectionIndices(this.selection)
        .map((index) => notes[index])
        .filter((note): note is Note => !!note)
        .map(cloneNote);
    } else {
      const note = this.activeNote();
      if (note) copied = [cloneNote(note)];
    }
    if (copied.length === 0) return;
    this.clipboard = copied;
    this.announce(this.translator.t('status.copied', { count: copied.length }));
    this.syncToolbar();
  }

  private paste(): void {
    if (this.readonlyMode || this.clipboard.length === 0) return;
    const count = this.clipboard.length;
    this.resetSelection();
    const insertIndex = clamp(this.cursor, 0, this.notes().length);
    this.cursor = insertIndex + count;
    this.selectionAnchor = this.cursor - 1;
    this.runCommand(new InsertNotesCommand(0, insertIndex, this.clipboard));
    this.announce(this.translator.t('status.pasted', { count }));
  }

  private selectAll(): void {
    const count = this.notes().length;
    if (count === 0) return;
    this.selection = { trackIndex: 0, start: 0, end: count };
    this.selectionAnchor = 0;
    this.loopEnabled = true;
    this.syncPlayerLoop();
    this.emit('selectionChange', cloneSelection(this.selection));
    this.emit('loopChange', this.getLoop());
    this.renderScore();
    this.syncToolbar();
  }

  private toggleLoop(): void {
    const count = this.notes().length;
    if (count === 0 || this.selection?.indices) return;
    if (this.selection) {
      this.loopEnabled = !this.loopEnabled;
    } else {
      this.selection = { trackIndex: 0, start: 0, end: count };
      this.selectionAnchor = 0;
      this.loopEnabled = true;
      this.emit('selectionChange', cloneSelection(this.selection));
      this.emit('loopChange', this.getLoop());
    }
    this.syncPlayerLoop();
    this.emit('loopChange', this.getLoop());
    this.renderScore();
    this.syncToolbar();
  }

  private isLoopActive(): boolean {
    return !!(this.loopEnabled && this.selection && !this.selection.indices);
  }

  private extendSelectionByArrow(delta: number): void {
    const notes = this.notes();
    if (notes.length === 0) return;
    const activeIndex = clamp(this.cursor > 0 ? this.cursor - 1 : 0, 0, notes.length - 1);
    if (this.selectionAnchor === null) this.selectionAnchor = activeIndex;
    const nextIndex = clamp(activeIndex + delta, 0, notes.length - 1);
    this.cursor = nextIndex + 1;
    this.inputDot = false;
    this.adoptOctaveFromActive();
    const selection = makeSelection(
      0,
      Math.min(this.selectionAnchor, nextIndex),
      Math.max(this.selectionAnchor, nextIndex) + 1,
    );
    this.selection = selection;
    this.loopEnabled = !!selection;
    this.syncPlayerLoop();
    this.emit('selectionChange', selection ? cloneSelection(selection) : null);
    this.emit('loopChange', this.getLoop());
    this.renderScore();
    this.syncToolbar();
    this.emit('cursorChange', this.cursor);
  }

  private setInputDuration(value: number): void {
    const allowed = DURATION_CHOICES.map((c) => c.value);
    let next = value;
    if (!allowed.some((v) => Math.abs(v - value) < 1e-6)) {
      next = allowed.reduce(
        (best, candidate) => (Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best),
        1,
      );
    }
    this.inputDuration = next;
    this.syncToolbar();
  }

  private stepDuration(shorter: boolean): void {
    const values = DURATION_CHOICES.map((c) => c.value);
    const currentIndex = values.findIndex((v) => Math.abs(v - this.inputDuration) < 1e-6);
    const index = currentIndex < 0 ? values.indexOf(1) : currentIndex;
    const next = shorter ? values[Math.min(values.length - 1, index + 1)] : values[Math.max(0, index - 1)];
    this.setInputDuration(next);
  }

  private changeKey(value: number): void {
    const target = normalizeKey(value);
    if (target === normalizeKey(this.score.key)) return;
    this.runCommand(new SetKeyTransposeCommand(target));
  }

  private changeTimeSignature(num: number, den: number): void {
    const current = this.score.timeSignature;
    if (current[0] === num && current[1] === den) return;
    this.runCommand(new SetTimeSignatureCommand([num, den]));
  }

  private changeTempo(value: number): void {
    if (!Number.isFinite(value)) {
      this.syncToolbar();
      return;
    }
    const tempo = normalizeTempo(value);
    if (tempo === this.score.tempo) {
      this.syncToolbar();
      return;
    }
    this.runCommand(new SetTempoCommand(tempo));
  }

  private transposeBy(semitones: number): void {
    if (this.readonlyMode) return;
    this.runCommand(new TransposeCommand({ semitones }));
  }

  private onLyricInput(value: string): void {
    if (this.readonlyMode) return;
    const index = this.cursor - 1;
    const notes = this.notes();
    const before = notes[index];
    if (!before) return;
    const after = cloneNote(before);
    if (value === '') delete after.lyric;
    else after.lyric = value;
    this.runUpdateNote(index, before, after, 'Edit lyric', `lyric:0:${index}`);
  }

  private onMetaInput(field: 'title' | 'composer', value: string): void {
    if (this.readonlyMode) return;
    this.setMetaValue(field, value, field === 'title' ? 'Edit title' : 'Edit composer', `meta:${field}`);
  }

  private setMetaValue(field: 'title' | 'composer', value: string, label: string, coalesceKey?: string): void {
    const current = this.score[field] ?? '';
    const normalizedBefore = current.trim().length > 0 ? current : undefined;
    const normalizedAfter = value.trim().length > 0 ? value : undefined;
    if (normalizedBefore === normalizedAfter) return;
    this.runCommand(new UpdateMetaCommand(field, value, label, coalesceKey));
  }

  private advanceLyric(): void {
    const notes = this.notes();
    if (this.cursor < notes.length) {
      this.cursor += 1;
      this.adoptOctaveFromActive();
      this.renderScore();
      this.syncToolbar();
      this.emit('cursorChange', this.cursor);
      const input = this.toolbarEl.querySelector('[data-action="lyric"]') as HTMLInputElement | null;
      if (input) {
        input.value = notes[this.cursor - 1]?.lyric ?? '';
        try {
          input.select();
        } catch {
          /* ignore */
        }
      }
    } else {
      const input = this.toolbarEl.querySelector('[data-action="lyric"]') as HTMLInputElement | null;
      input?.blur();
      this.focusScore();
    }
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------

  private attachEvents(): void {
    const signal = this.abort.signal;
    this.root.addEventListener('click', this.handleClick, { signal });
    this.root.addEventListener('change', this.handleChange, { signal });
    this.root.addEventListener('input', this.handleInput, { signal });
    this.root.addEventListener('focusout', this.handleFocusOut, { signal });
    this.root.addEventListener('keydown', this.handleKeyDown, { signal });
    this.scoreEl.addEventListener('pointerdown', this.handleScorePointerDown, { signal });
    this.scoreEl.addEventListener('dblclick', this.handleScoreDoubleClick, { signal });
  }

  private handleClick = (event: MouseEvent): void => {
    const target = event.target as Element | null;
    const el = target?.closest?.('[data-action]') as HTMLElement | null;
    if (!el || !this.root.contains(el)) return;
    if (el.tagName !== 'BUTTON') return;
    const action = el.getAttribute('data-action');
    if (action?.startsWith('ext:')) {
      const key = action.slice(4);
      const entry = this.extensionToolbarActions.get(key);
      if (!entry) return;
      if (
        this.callExtensionFlag(entry.extension.id, 'toolbar', entry.action.hidden, false) ||
        this.callExtensionFlag(entry.extension.id, 'toolbar', entry.action.disabled, false)
      ) {
        return;
      }
      try {
        entry.action.onActivate();
      } catch (error) {
        this.emitExtensionError(entry.extension.id, 'toolbar', error);
      }
      this.focusScore();
      return;
    }
    switch (action) {
      case 'play':
        this.togglePlay();
        this.focusScore();
        break;
      case 'stop':
        this.stop();
        this.focusScore();
        break;
      case 'loop':
        this.toggleLoop();
        this.focusScore();
        break;
      case 'dot':
        this.toggleDotAction();
        this.focusScore();
        break;
      case 'rest':
        this.insertRest();
        this.focusScore();
        break;
      case 'tie':
        this.toggleTie();
        this.focusScore();
        break;
      case 'sharp':
        this.toggleSharp();
        this.focusScore();
        break;
      case 'input-sound':
        this.setInputSound(!this.inputSound, { persist: true });
        this.focusScore();
        break;
      case 'perform-extensions':
        this.setPerformExtensions(!this.performExtensions);
        this.focusScore();
        break;
      case 'zoom-in':
        this.setZoom(stepZoom(this.zoom, 1), { persist: true });
        this.focusScore();
        break;
      case 'zoom-out':
        this.setZoom(stepZoom(this.zoom, -1), { persist: true });
        this.focusScore();
        break;
      case 'grace':
        this.toggleGrace();
        this.focusScore();
        break;
      case 'import': {
        if (!this.importEnabled) break;
        const input = this.toolbarEl.querySelector('[data-action="import-file"]') as HTMLInputElement | null;
        input?.click();
        break;
      }
      case 'octave-down':
        this.changeOctave(-1);
        this.focusScore();
        break;
      case 'octave-up':
        this.changeOctave(1);
        this.focusScore();
        break;
      case 'undo':
        this.undo();
        this.focusScore();
        break;
      case 'redo':
        this.redo();
        this.focusScore();
        break;
      case 'copy':
        this.copySelectionOrNote();
        this.focusScore();
        break;
      case 'paste':
        this.paste();
        this.focusScore();
        break;
      case 'delete':
        if (this.selection) this.deleteSelection();
        else if (this.cursor > 0) this.deleteBackward();
        else this.deleteForward();
        this.focusScore();
        break;
      case 'transpose-down':
        this.transposeBy(-1);
        this.focusScore();
        break;
      case 'transpose-up':
        this.transposeBy(1);
        this.focusScore();
        break;
      case 'view-jianpu':
        this.setView('jianpu', { persist: true });
        this.focusScore();
        break;
      case 'view-staff':
        this.setView('staff', { persist: true });
        this.focusScore();
        break;
      case 'theme':
        this.toggleTheme();
        break;
      case 'lang':
        this.toggleLanguage();
        this.focusScore();
        break;
      default:
        break;
    }
  };

  private handleChange = (event: Event): void => {
    const el = event.target as HTMLElement | null;
    if (!el) return;
    const action = el.getAttribute('data-action');
    if (!action) return;
    switch (action) {
      case 'rate':
        this.setRate(Number((el as HTMLSelectElement).value));
        this.focusScore();
        break;
      case 'key':
        this.changeKey(Number((el as HTMLSelectElement).value));
        this.focusScore();
        break;
      case 'time': {
        const [num, den] = (el as HTMLSelectElement).value.split('/').map((part) => Number(part));
        if (Number.isFinite(num) && Number.isFinite(den)) {
          this.changeTimeSignature(num, den);
          this.focusScore();
        }
        break;
      }
      case 'tempo':
        this.changeTempo(Number((el as HTMLInputElement).value));
        this.focusScore();
        break;
      case 'duration':
        this.setInputDuration(Number((el as HTMLSelectElement).value));
        this.focusScore();
        break;
      case 'grace-degree':
        this.setGraceDegree(Number((el as HTMLSelectElement).value));
        this.focusScore();
        break;
      case 'input-method':
        this.setInputMethod((el as HTMLSelectElement).value as InputMethodSetting, { persist: true });
        this.focusScore();
        break;
      case 'zoom':
        this.setZoom(Number((el as HTMLSelectElement).value), { persist: true });
        this.focusScore();
        break;
      case 'import-file': {
        const input = el as HTMLInputElement;
        const file = input.files?.[0];
        if (file) void this.importFile(file);
        input.value = '';
        break;
      }
      case 'export': {
        if (!this.exportEnabled) break;
        const select = el as HTMLSelectElement;
        const format = select.value;
        if (
          format === 'json' ||
          format === 'musicxml' ||
          format === 'midi' ||
          format === 'svg' ||
          format === 'png' ||
          format === 'pdf'
        ) {
          void Promise.resolve(this.downloadScore(format)).catch(() => undefined);
        }
        select.value = '';
        break;
      }
      default:
        break;
    }
  };

  private handleInput = (event: Event): void => {
    const el = event.target as HTMLElement | null;
    if (!el) return;
    const action = el.getAttribute('data-action');
    if (action === 'lyric') {
      this.onLyricInput((el as HTMLInputElement).value);
    } else if (action === 'title' || action === 'composer') {
      this.onMetaInput(action, (el as HTMLInputElement).value);
    }
  };

  private handleFocusOut = (event: FocusEvent): void => {
    const el = event.target as HTMLInputElement | null;
    if (!el) return;
    const action = el.getAttribute('data-action');
    if (action !== 'title' && action !== 'composer') return;
    const trimmed = el.value.trim();
    if (trimmed === el.value) return;
    el.value = trimmed;
    this.setMetaValue(action, trimmed, action === 'title' ? 'Edit title' : 'Edit composer', `meta:${action}`);
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing) return;
    const target = event.target as HTMLElement | null;
    if (target) {
      const action = target.getAttribute?.('data-action');
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (action === 'lyric') {
          if (event.key === 'Enter') {
            event.preventDefault();
            this.advanceLyric();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            target.blur();
            this.focusScore();
          }
        } else if (event.key === 'Escape' || event.key === 'Enter') {
          event.preventDefault();
          (target as HTMLInputElement).blur();
          this.focusScore();
        }
        return;
      }
      if (tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') {
        if (event.key === 'Escape') this.focusScore();
        return;
      }
    }

    const mod = event.metaKey || event.ctrlKey;
    if (mod) {
      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        if (event.shiftKey) this.redo();
        else this.undo();
        return;
      }
      if (key === 'y') {
        event.preventDefault();
        this.redo();
        return;
      }
      if (key === 'c') {
        if (!this.readonlyMode) {
          event.preventDefault();
          this.copySelectionOrNote();
        }
        return;
      }
      if (key === 'v') {
        if (!this.readonlyMode) {
          event.preventDefault();
          this.paste();
        }
        return;
      }
      if (key === 'a') {
        event.preventDefault();
        this.selectAll();
        return;
      }
      if (key === '+' || key === '=') {
        event.preventDefault();
        this.setZoom(stepZoom(this.zoom, 1), { persist: true });
        return;
      }
      if (key === '-' || key === '_') {
        event.preventDefault();
        this.setZoom(stepZoom(this.zoom, -1), { persist: true });
        return;
      }
      if (key === '0') {
        event.preventDefault();
        this.setZoom(1, { persist: true });
        return;
      }
      return;
    }

    if (event.key === ' ' || event.code === 'Space') {
      event.preventDefault();
      this.togglePlay();
      return;
    }

    if (event.key === 'Escape') {
      if (this.selection) {
        event.preventDefault();
        this.clearSelection();
      }
      return;
    }

    if (this.readonlyMode) return;

    if (event.key === '#' || (event.code === 'Digit3' && event.shiftKey)) {
      event.preventDefault();
      this.toggleSharp();
      return;
    }
    const inputMethod = this.getInputMethod();
    if (inputMethod === 'staff') {
      if (!event.shiftKey && event.key.length === 1) {
        const letter = event.key.toLowerCase();
        if (letter in STAFF_INPUT_SEMITONES) {
          event.preventDefault();
          this.insertStaffNote(letter);
          return;
        }
      }
    } else if (event.key >= '1' && event.key <= '7') {
      event.preventDefault();
      this.insertDegree(Number(event.key));
      return;
    }
    if (event.key === '0') {
      event.preventDefault();
      this.insertRest();
      return;
    }
    if (event.key === '.') {
      event.preventDefault();
      this.toggleDotAction();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (event.shiftKey) this.extendSelectionByArrow(-1);
      else this.moveCursor(-1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (event.shiftKey) this.extendSelectionByArrow(1);
      else this.moveCursor(1);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.changeOctave(1);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.changeOctave(-1);
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      this.deleteBackward();
      return;
    }
    if (event.key === 'Delete') {
      event.preventDefault();
      this.deleteForward();
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      this.stepDuration(true);
      return;
    }
    if (event.key === '=' || event.key === '+') {
      event.preventDefault();
      this.stepDuration(false);
      return;
    }
    if (event.key.toLowerCase() === 't') {
      event.preventDefault();
      this.toggleTie();
      return;
    }
    if (event.key.toLowerCase() === 'g') {
      event.preventDefault();
      this.toggleGrace();
      return;
    }
    if (event.key.toLowerCase() === 'l') {
      event.preventDefault();
      const input = this.toolbarEl.querySelector('[data-action="lyric"]') as HTMLInputElement | null;
      if (input && !input.disabled) {
        input.focus();
        try {
          input.select();
        } catch {
          /* ignore */
        }
      }
      return;
    }
  };

  private handleScorePointerDown = (event: PointerEvent): void => {
    if (event.button !== undefined && event.button !== 0) return;
    const target = event.target as Element | null;
    const noteEl = target?.closest?.('[data-note-index]') as Element | null;
    this.focusScore();
    if (!noteEl || !this.scoreEl.contains(noteEl)) {
      if (this.selection) this.clearSelection();
      return;
    }
    event.preventDefault();
    const rawIndex = noteEl.getAttribute('data-note-index');
    if (rawIndex === null) return;
    const anchor = Number(rawIndex);
    if (!Number.isFinite(anchor)) return;
    this.startPointerInteraction(event, anchor);
  };

  private startPointerInteraction(event: PointerEvent, anchor: number): void {
    const startX = event.clientX;
    const startY = event.clientY;
    const shiftKey = event.shiftKey;
    const metaKey = event.metaKey || event.ctrlKey;
    let dragging = false;
    let hoverIndex = anchor;

    const onMove = (ev: PointerEvent): void => {
      if (!dragging && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 5) dragging = true;
      if (!dragging) return;
      const found = this.noteIndexFromPoint(ev.clientX, ev.clientY);
      if (found !== null) hoverIndex = found;
      const next = makeSelection(0, Math.min(anchor, hoverIndex), Math.max(anchor, hoverIndex) + 1);
      if (!sameSelection(next, this.selection)) {
        this.selection = next;
        this.selectionAnchor = anchor;
        this.loopEnabled = !!next;
        this.syncPlayerLoop();
        this.emit('selectionChange', next ? cloneSelection(next) : null);
        this.emit('loopChange', this.getLoop());
        this.renderScore();
        this.syncToolbar();
      }
    };

    const cleanup = (): void => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    const onUp = (ev: PointerEvent): void => {
      cleanup();
      void ev;
      if (!dragging) this.handleNoteClick(anchor, { shiftKey, metaKey });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  private noteIndexFromPoint(x: number, y: number): number | null {
    try {
      if (typeof document.elementFromPoint !== 'function') return null;
      const el = document.elementFromPoint(x, y) as Element | null;
      const noteEl = el?.closest?.('[data-note-index]') as Element | null;
      if (!noteEl) return null;
      if (!this.scoreEl.contains(noteEl) && !this.mountNode.contains(noteEl)) return null;
      const raw = noteEl.getAttribute('data-note-index');
      if (raw === null) return null;
      const index = Number(raw);
      return Number.isFinite(index) ? index : null;
    } catch {
      return null;
    }
  }

  private handleNoteClick(
    index: number,
    modifiers: { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean } = {},
  ): void {
    const notes = this.notes();
    if (!notes[index]) return;

    if (modifiers.shiftKey) {
      const anchor = this.selectionAnchor ?? (this.cursor > 0 ? Math.min(this.cursor - 1, notes.length - 1) : index);
      const selection = makeSelection(0, Math.min(anchor, index), Math.max(anchor, index) + 1);
      this.selection = selection;
      this.selectionAnchor = anchor;
      this.loopEnabled = !!selection;
      if (!this.readonlyMode) {
        this.cursor = clamp(index + 1, 0, notes.length);
        this.inputDot = false;
        this.adoptOctaveFromActive();
        this.emit('cursorChange', this.cursor);
      }
      this.syncPlayerLoop();
      this.emit('selectionChange', selection ? cloneSelection(selection) : null);
      this.emit('loopChange', this.getLoop());
      this.renderScore();
      this.syncToolbar();
      return;
    }

    if (modifiers.metaKey || modifiers.ctrlKey) {
      let current = this.selection ? selectionIndices(this.selection) : [];
      const anchor = this.selectionAnchor;
      if (!this.selection && anchor !== null && anchor !== index && anchor >= 0 && anchor < notes.length) {
        current = [anchor];
      }
      const next = current.includes(index) ? current.filter((item) => item !== index) : [...current, index];
      const selection = makeIndicesSelection(0, next, notes.length);
      this.selection = selection;
      this.selectionAnchor = index;
      this.loopEnabled = !!selection && !selection.indices;
      this.syncPlayerLoop();
      this.emit('selectionChange', selection ? cloneSelection(selection) : null);
      this.emit('loopChange', this.getLoop());
      this.renderScore();
      this.syncToolbar();
      return;
    }

    if (this.selection?.indices) {
      this.selection = null;
      this.loopEnabled = false;
      this.syncPlayerLoop();
      this.emit('selectionChange', null);
      this.emit('loopChange', null);
      if (this.readonlyMode) {
        this.renderScore();
        this.syncToolbar();
      }
    }
    this.selectionAnchor = index;
    this.player.seekToNote(index);
    if (!this.readonlyMode) {
      this.cursor = clamp(index + 1, 0, notes.length);
      this.inputDot = false;
      this.adoptOctaveFromActive();
      this.renderScore();
      this.syncToolbar();
      this.emit('cursorChange', this.cursor);
    }
  }

  private handleScoreDoubleClick = (event: MouseEvent): void => {
    const target = event.target as Element | null;
    const noteEl = target?.closest?.('[data-note-index]') as Element | null;
    if (!noteEl) return;
    const rawMeasure = noteEl.getAttribute('data-measure-index');
    if (rawMeasure === null) return;
    const measureIndex = Number(rawMeasure);
    const notes = this.notes();
    const measures = splitMeasures(notes, measureCapacity(this.score.timeSignature));
    const measure = measures.find((m) => m.index === measureIndex);
    if (!measure || measure.notes.length === 0) return;
    const start = measure.notes[0].index;
    const end = measure.notes[measure.notes.length - 1].index + 1;
    this.selection = { trackIndex: 0, start, end };
    this.loopEnabled = true;
    this.syncPlayerLoop();
    this.emit('selectionChange', { ...this.selection });
    this.emit('loopChange', this.getLoop());
    this.renderScore();
    this.syncToolbar();
  };

  // ---------------------------------------------------------------------------
  // Theme / language
  // ---------------------------------------------------------------------------

  private toggleLanguage(): void {
    if (!this.languageEnabled || this.langSetting !== 'auto') return;
    const current = this.translator.lang;
    const next: KnownLanguage = current === 'en' ? 'zh' : 'en';
    setStoredLanguage(next);
    this.applyLanguage(next);
  }

  private applyLanguage(lang: KnownLanguage): void {
    this.translator = createTranslator(lang, this.config.catalogs);
    this.renderToolbar();
    this.scoreEl.setAttribute('aria-label', this.translator.t('aria.score'));
    this.emit('languageChange', this.translator.lang);
  }

  private toggleTheme(): void {
    if (!this.themeEnabled || this.themeSetting !== 'auto') return;
    const next: ResolvedTheme = this.resolvedTheme === 'dark' ? 'light' : 'dark';
    setStoredTheme(next);
    this.applyResolvedTheme(next);
  }

  private applyResolvedTheme(theme: ResolvedTheme): void {
    this.resolvedTheme = theme;
    applyThemeToElement(this.root, theme);
    this.syncToolbar();
    this.emit('themeChange', theme);
  }

  private watchTheme(): void {
    this.themeUnwatch?.();
    this.themeUnwatch = watchSystemTheme((systemTheme) => {
      if (this.themeEnabled) {
        if (this.themeSetting !== 'auto') return;
        if (getStoredTheme()) return;
      }
      if (systemTheme === this.resolvedTheme) return;
      this.applyResolvedTheme(systemTheme);
    });
  }

  private watchLanguage(): void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    window.addEventListener(
      'languagechange',
      () => {
        if (this.languageEnabled) return;
        const next = detectBrowserLanguage();
        if (next === this.translator.lang) return;
        this.applyLanguage(next);
      },
      { signal: this.abort.signal },
    );
  }

  private setupResizeObserver(): void {
    const schedule = (): void => {
      if (this.destroyed || this.resizeRaf !== null) return;
      const raf =
        typeof requestAnimationFrame === 'function'
          ? requestAnimationFrame
          : (cb: FrameRequestCallback) => setTimeout(() => cb(0), 16);
      this.resizeRaf = raf(() => {
        this.resizeRaf = null;
        if (this.destroyed) return;
        const width = this.getWidth();
        if (Math.abs(width - this.lastRenderWidth) >= 2) this.renderScore();
      }) as unknown as number;
    };
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(schedule);
      this.resizeObserver.observe(this.root);
    } else {
      window.addEventListener('resize', schedule, { signal: this.abort.signal });
    }
  }

  private emit<K extends EditorEventName>(event: K, ...args: Parameters<EditorEvents[K]>): void {
    const set = this.listeners.get(event);
    if (set) {
      for (const handler of Array.from(set)) {
        (handler as (...a: unknown[]) => void)(...args);
      }
    }
    const first = args[0] as unknown;
    switch (event) {
      case 'change':
        this.config.onChange?.(first as Score);
        break;
      case 'selectionChange':
        this.config.onSelectionChange?.(first as Selection | null);
        break;
      case 'playStateChange':
        this.config.onPlayStateChange?.(first as boolean);
        break;
      case 'themeChange':
        this.config.onThemeChange?.(first as ResolvedTheme);
        break;
      case 'languageChange':
        this.config.onLanguageChange?.(first as KnownLanguage);
        break;
      case 'extensionError':
        this.config.onExtensionError?.(first as ExtensionErrorDetail);
        break;
      default:
        break;
    }
  }
}

export function createEditor(config: EditorConfig): DuoScoreEditor {
  return new DuoScoreEditor(config);
}
