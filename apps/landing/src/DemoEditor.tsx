import { useEffect, useRef, useState } from 'react';
import { DEMO_SCORES as CORE_DEMO_SCORES, createEmptyScore, scoreFromJSON, type Score } from '@duoscore/core';
import {
  createEditor,
  type DuoScoreEditor,
  type KnownLanguage,
  type ResolvedTheme,
  type Translator,
} from '@duoscore/editor';
import { exportJSON, exportMIDI, exportMusicXML, exportPDF, exportPNG, exportSVG } from '@duoscore/io';
import { TEMP_SONG_ID, createTempSongScore } from './temporary-song';

const DEMO_STORAGE_KEY = 'duoscore.landing.demo.v1';
const DEMO_SONG_STORAGE_KEY = 'duoscore.landing.demo.song';
const DEFAULT_SONG_ID = 'ode-to-joy';

type SongDefinition = { id: string; title: string; create: () => Score };

const DEMO_SCORES: SongDefinition[] = [
  ...CORE_DEMO_SCORES,
  { id: TEMP_SONG_ID, title: '弥渡山歌', create: createTempSongScore },
];

const getDemoScore = (id: string): SongDefinition | undefined => DEMO_SCORES.find((song) => song.id === id);
const createDemoScoreById = (id: string): Score => (getDemoScore(id) ?? DEMO_SCORES[0]).create();

interface DemoEditorProps {
  t: Translator['t'];
  onEditorReady: (editor: DuoScoreEditor) => void;
  onEditorDestroy: () => void;
  onLanguageChange: (lang: KnownLanguage) => void;
  onThemeChange: (theme: ResolvedTheme) => void;
}

type ExportKind = 'json' | 'musicxml' | 'midi' | 'svg' | 'png' | 'pdf';

function loadInitialState(): { score: Score; restored: boolean; songId: string } {
  try {
    const url = new URL(window.location.href);
    const requestedId = url.searchParams.get('song');
    const requestedSong = requestedId ? getDemoScore(requestedId) : undefined;
    if (requestedSong) {
      const score = requestedSong.create();
      window.localStorage.setItem(DEMO_STORAGE_KEY, exportJSON(score, false));
      window.localStorage.setItem(DEMO_SONG_STORAGE_KEY, requestedSong.id);
      url.searchParams.delete('song');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      return { score, restored: false, songId: requestedSong.id };
    }
  } catch {
    /* URL/localStorage may be unavailable */
  }

  let savedSongId: string | null = null;
  try {
    savedSongId = window.localStorage.getItem(DEMO_SONG_STORAGE_KEY);
  } catch {
    /* storage may be unavailable */
  }
  const validSavedId = savedSongId && getDemoScore(savedSongId) ? savedSongId : null;
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const score = scoreFromJSON(raw);
      const matched = DEMO_SCORES.find((song) => song.title === score.title);
      const songId = validSavedId ?? matched?.id ?? DEFAULT_SONG_ID;
      return { score, restored: true, songId };
    }
  } catch {
    /* fall through to the sample score */
  }
  const songId = validSavedId ?? DEFAULT_SONG_ID;
  return { score: createDemoScoreById(songId), restored: false, songId };
}

function fileBaseName(title: string | undefined): string {
  const clean = (title ?? '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return clean || 'duoscore-score';
}

function downloadBlob(blob: Blob, filename: string): void {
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

export function DemoEditor(props: DemoEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<DuoScoreEditor | null>(null);
  const callbacksRef = useRef(props);
  callbacksRef.current = props;
  const initialRef = useRef<{ score: Score; restored: boolean; songId: string } | null>(null);
  if (!initialRef.current) initialRef.current = loadInitialState();
  const exportTimerRef = useRef<number | null>(null);

  const [saved, setSaved] = useState(initialRef.current.restored);
  const [songId, setSongId] = useState(initialRef.current.songId);
  const [exportedKind, setExportedKind] = useState<ExportKind | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [readonly, setReadonlyState] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !initialRef.current) return;
    const editor = createEditor({
      container,
      score: initialRef.current.score,
      view: 'auto',
      lang: 'auto',
      theme: 'auto',
    });
    editorRef.current = editor;
    callbacksRef.current.onEditorReady(editor);
    try {
      const params = new URLSearchParams(window.location.search);
      const watermark = params.get('watermark')?.trim();
      if (watermark) {
        editor.setWatermark({ text: watermark, enabled: params.get('watermarkEnabled') !== 'false' });
      }
    } catch {
      /* URL may be unavailable */
    }

    const unsubscribers = [
      editor.on('change', (score) => {
        try {
          window.localStorage.setItem(DEMO_STORAGE_KEY, exportJSON(score, false));
          setSaved(true);
        } catch {
          /* storage may be unavailable (private mode) */
        }
      }),
      editor.on('languageChange', (lang) => callbacksRef.current.onLanguageChange(lang)),
      editor.on('themeChange', (theme) => callbacksRef.current.onThemeChange(theme)),
    ];

    return () => {
      for (const unsubscribe of unsubscribers) unsubscribe();
      editor.destroy();
      editorRef.current = null;
      callbacksRef.current.onEditorDestroy();
      if (exportTimerRef.current !== null) window.clearTimeout(exportTimerRef.current);
    };
  }, []);

  const loadSong = (id: string) => {
    const editor = editorRef.current;
    const song = getDemoScore(id);
    if (!editor || !song || readonly) return;
    editor.loadScore(song.create());
    setSongId(song.id);
    try {
      window.localStorage.setItem(DEMO_SONG_STORAGE_KEY, song.id);
    } catch {
      /* storage may be unavailable */
    }
    editor.focusScore();
  };

  const resetSample = () => {
    loadSong(songId);
  };

  const clearScore = () => {
    const editor = editorRef.current;
    if (!editor || readonly) return;
    editor.loadScore(createEmptyScore());
    editor.focusScore();
  };

  const toggleReadonly = () => {
    const next = !readonly;
    setReadonlyState(next);
    editorRef.current?.setReadonly(next);
  };

  const exportScore = async (format: ExportKind) => {
    const editor = editorRef.current;
    if (!editor) return;
    const score = editor.getScore();
    const base = fileBaseName(score.title);
    try {
      if (format === 'json') {
        downloadBlob(new Blob([exportJSON(score, true)], { type: 'application/json' }), `${base}.json`);
      } else if (format === 'musicxml') {
        downloadBlob(
          new Blob([exportMusicXML(score)], { type: 'application/vnd.recordare.musicxml+xml' }),
          `${base}.musicxml`,
        );
      } else if (format === 'midi') {
        const bytes = exportMIDI(score);
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        downloadBlob(new Blob([copy.buffer], { type: 'audio/midi' }), `${base}.mid`);
      } else if (format === 'svg') {
        const svg = exportSVG(score, { view: editor.getView(), theme: 'light' });
        downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${base}.svg`);
      } else if (format === 'png') {
        setExportingPng(true);
        const bytes = await exportPNG(score, { view: editor.getView(), theme: 'light' });
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        downloadBlob(new Blob([copy.buffer], { type: 'image/png' }), `${base}.png`);
      } else {
        setExportingPdf(true);
        const bytes = await exportPDF(score, { view: editor.getView(), theme: 'light' });
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        downloadBlob(new Blob([copy.buffer], { type: 'application/pdf' }), `${base}.pdf`);
      }
      setExportedKind(format);
      if (exportTimerRef.current !== null) window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = window.setTimeout(() => setExportedKind(null), 1800);
    } finally {
      if (format === 'pdf') setExportingPdf(false);
      if (format === 'png') setExportingPng(false);
    }
  };

  const t = props.t;
  const labelFor = (format: ExportKind, labelKey: string): string =>
    exportedKind === format ? t('site.demo.exported') : t(labelKey);

  return (
    <div className="demo-shell">
      <div className="demo-bar">
        <div className="demo-bar-info">
          <span className={`demo-status${saved ? ' is-saved' : ''}`}>
            <span className="demo-status-dot" aria-hidden="true" />
            {saved ? t('site.demo.saved') : t('site.demo.notSaved')}
          </span>
          <span className="demo-bar-sep" aria-hidden="true" />
          <select
            className="chip-select"
            data-demo-song
            aria-label={t('site.demo.songLabel')}
            title={t('site.demo.songLabel')}
            value={songId}
            onChange={(event) => loadSong(event.target.value)}
            disabled={readonly}
          >
            {DEMO_SCORES.map((song) => (
              <option key={song.id} value={song.id}>
                {t(`site.demo.song.${song.id}`)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="chip-btn chip-btn-toggle"
            aria-pressed={readonly}
            onClick={toggleReadonly}
            title={t('site.demo.readonly')}
          >
            <span className="toggle-indicator" aria-hidden="true" />
            {t('site.demo.readonly')}
          </button>
        </div>
        <div className="demo-actions">
          <button type="button" className="chip-btn chip-btn-quiet" onClick={resetSample} disabled={readonly}>
            {t('site.demo.reset')}
          </button>
          <button type="button" className="chip-btn chip-btn-quiet" onClick={clearScore} disabled={readonly}>
            {t('site.demo.clear')}
          </button>
          <div className="demo-export-group" role="group" aria-label={t('site.demo.exportLabel')}>
            <span className="demo-export-label" aria-hidden="true">
              {t('site.demo.exportLabel')}
            </span>
            <button type="button" className="export-btn export-btn-primary" onClick={() => void exportScore('json')}>
              {labelFor('json', 'site.demo.export')}
            </button>
            <button type="button" className="export-btn" onClick={() => void exportScore('musicxml')}>
              {labelFor('musicxml', 'site.demo.exportMusicXml')}
            </button>
            <button type="button" className="export-btn" onClick={() => void exportScore('midi')}>
              {labelFor('midi', 'site.demo.exportMidi')}
            </button>
            <button type="button" className="export-btn" onClick={() => void exportScore('svg')}>
              {labelFor('svg', 'site.demo.exportSvg')}
            </button>
            <button
              type="button"
              className="export-btn"
              onClick={() => void exportScore('png')}
              disabled={exportingPng}
            >
              {exportingPng ? t('site.demo.exported') : labelFor('png', 'site.demo.exportPng')}
            </button>
            <button
              type="button"
              className="export-btn"
              onClick={() => void exportScore('pdf')}
              disabled={exportingPdf}
            >
              {exportingPdf ? t('site.demo.exported') : labelFor('pdf', 'site.demo.exportPdf')}
            </button>
          </div>
        </div>
      </div>
      <div ref={containerRef} className="demo-editor" />
    </div>
  );
}
