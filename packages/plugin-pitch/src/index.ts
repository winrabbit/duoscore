import type { Note, NoteAccidental, Score, Selection } from '@duoscore/core';
import type { EditorExtension, EditorExtensionApi } from '@duoscore/editor';
import type { PlaybackContext, PlaybackEvent } from '@duoscore/player';
import type { MeasureBox, NoteBox, RenderExtensionContext } from '@duoscore/render';

export const PLUGIN_ID = 'duoscore.pitch';
export const PLUGIN_VERSION = 1;

export type AccidentalKind = 'sharp' | 'flat' | 'natural' | 'double-sharp' | 'double-flat';
export type OttavaKind = '8va' | '8vb' | '15ma' | '15mb';

export interface PitchNoteData {
  accidental?: AccidentalKind;
  ottava?: OttavaKind;
}

const ACCIDENTAL_KINDS: AccidentalKind[] = ['sharp', 'flat', 'natural', 'double-sharp', 'double-flat'];
const OTTAVA_KINDS: OttavaKind[] = ['8va', '8vb', '15ma', '15mb'];
const ACCIDENTAL_OFFSET: Record<AccidentalKind, number> = {
  sharp: 1,
  flat: -1,
  natural: 0,
  'double-sharp': 2,
  'double-flat': -2,
};
const ACCIDENTAL_SYMBOL: Record<AccidentalKind, NoteAccidental> = {
  sharp: '#',
  flat: 'b',
  natural: 'n',
  'double-sharp': '##',
  'double-flat': 'bb',
};
const OTTAVA_OFFSET: Record<OttavaKind, number> = {
  '8va': 12,
  '8vb': -12,
  '15ma': 24,
  '15mb': -24,
};
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11] as const;

const LABELS = {
  en: {
    plugin: 'Pitch',
    panelTitle: 'Pitch Marks',
    accidentals: 'Accidentals',
    ottava: 'Octave marks',
    clear: 'Clear pitch marks',
    none: 'Select a note or range',
    selection: (count: number, start: number, end: number) =>
      count === 1 ? `Note ${start + 1}` : `Notes ${start + 1}–${end + 1}`,
    sharp: 'Sharp',
    flat: 'Flat',
    natural: 'Natural',
    'double-sharp': 'Double sharp',
    'double-flat': 'Double flat',
    '8va': '8va',
    '8vb': '8vb',
    '15ma': '15ma',
    '15mb': '15mb',
  },
  zh: {
    plugin: '音高',
    panelTitle: '音高类记号',
    accidentals: '变音记号',
    ottava: '八度记号',
    clear: '清除音高记号',
    none: '请选择音符或范围',
    selection: (count: number, start: number, end: number) =>
      count === 1 ? `第 ${start + 1} 个音符` : `第 ${start + 1}–${end + 1} 个音符`,
    sharp: '升号',
    flat: '降号',
    natural: '还原号',
    'double-sharp': '重升',
    'double-flat': '重降',
    '8va': '高八度 8va',
    '8vb': '低八度 8vb',
    '15ma': '高两八度 15ma',
    '15mb': '低两八度 15mb',
  },
} as const;

function labelsFor(api: EditorExtensionApi) {
  return api.editor.getLanguage() === 'zh' ? LABELS.zh : LABELS.en;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readNoteData(note: Note | undefined): PitchNoteData {
  const record = note?.extensions?.[PLUGIN_ID];
  if (!record || !record.data || typeof record.data !== 'object' || Array.isArray(record.data)) return {};
  const data = record.data as Record<string, unknown>;
  const result: PitchNoteData = {};
  if (typeof data.accidental === 'string' && (ACCIDENTAL_KINDS as string[]).includes(data.accidental)) {
    result.accidental = data.accidental as AccidentalKind;
  }
  if (typeof data.ottava === 'string' && (OTTAVA_KINDS as string[]).includes(data.ottava)) {
    result.ottava = data.ottava as OttavaKind;
  }
  return result;
}

function writeNoteData(note: Note, data: PitchNoteData): void {
  if (!data.accidental && !data.ottava) {
    if (note.extensions && PLUGIN_ID in note.extensions) {
      delete note.extensions[PLUGIN_ID];
      if (Object.keys(note.extensions).length === 0) delete note.extensions;
    }
    return;
  }
  const payload: Record<string, unknown> = {};
  if (data.accidental) payload.accidental = data.accidental;
  if (data.ottava) payload.ottava = data.ottava;
  if (!note.extensions) note.extensions = {};
  note.extensions[PLUGIN_ID] = { version: PLUGIN_VERSION, data: payload as never };
}

function selectionTargets(score: Score, selection: Selection | null, activeIndex: number | null): number[] {
  const notes = score.tracks[0]?.notes ?? [];
  let indices: number[] = [];
  if (selection) {
    if (selection.indices && selection.indices.length > 0) indices = [...selection.indices];
    else for (let i = selection.start; i < selection.end; i++) indices.push(i);
  } else if (activeIndex !== null) {
    indices = [activeIndex];
  }
  return Array.from(new Set(indices))
    .filter((index) => index >= 0 && index < notes.length && notes[index].pitch !== -1)
    .sort((a, b) => a - b);
}

function canonicalSpelling(pitch: number, key: number): { degree: number; accidental: '' | '#' | 'b'; octave: number } {
  const k = ((Math.round(key) % 12) + 12) % 12;
  const rel = pitch - 60 - k;
  const octave = Math.floor(rel / 12);
  const pc = ((rel % 12) + 12) % 12;
  switch (pc) {
    case 1:
      return { degree: 1, accidental: '#', octave };
    case 3:
      return { degree: 2, accidental: '#', octave };
    case 6:
      return { degree: 4, accidental: '#', octave };
    case 8:
      return { degree: 5, accidental: '#', octave };
    case 10:
      return { degree: 7, accidental: 'b', octave };
    default: {
      const degree = [1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 7, 7][pc] ?? 1;
      return { degree, accidental: '', octave };
    }
  }
}

function degreePitch(degree: number, octave: number, key: number): number {
  const k = ((Math.round(key) % 12) + 12) % 12;
  return 60 + k + octave * 12 + MAJOR_SCALE[Math.min(6, Math.max(0, degree - 1))];
}

function toggleAccidental(api: EditorExtensionApi, kind: AccidentalKind): void {
  api.updateScore(`Toggle ${kind}`, (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    for (const index of targets) {
      const note = notes[index];
      const data = readNoteData(note);
      const spelling = note.spelling ? { ...note.spelling } : canonicalSpelling(note.pitch, draft.key);
      const naturalPitch = degreePitch(spelling.degree, spelling.octave, draft.key);
      if (data.accidental === kind) {
        note.pitch = clamp(naturalPitch, 0, 127);
        delete note.spelling;
        delete data.accidental;
      } else {
        note.pitch = clamp(naturalPitch + ACCIDENTAL_OFFSET[kind], 0, 127);
        note.spelling = {
          degree: spelling.degree,
          accidental: ACCIDENTAL_SYMBOL[kind],
          octave: spelling.octave,
        };
        data.accidental = kind;
      }
      writeNoteData(note, data);
    }
  });
}

function toggleOttava(api: EditorExtensionApi, kind: OttavaKind): void {
  api.updateScore(`Toggle ${kind}`, (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    const allHave = targets.every((index) => readNoteData(notes[index]).ottava === kind);
    for (const index of targets) {
      const data = readNoteData(notes[index]);
      if (allHave) delete data.ottava;
      else data.ottava = kind;
      writeNoteData(notes[index], data);
    }
  });
}

function clearMarks(api: EditorExtensionApi): void {
  api.updateScore('Clear pitch marks', (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    for (const index of selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex())) {
      const note = notes[index];
      const data = readNoteData(note);
      if (data.accidental && note.spelling) {
        note.pitch = clamp(degreePitch(note.spelling.degree, note.spelling.octave, draft.key), 0, 127);
        delete note.spelling;
      }
      writeNoteData(note, {});
    }
  });
}

function buildPanel(api: EditorExtensionApi): { element: HTMLElement; update: (api: EditorExtensionApi) => void } {
  const element = document.createElement('div');
  element.className = 'ds-pitch-panel';
  element.innerHTML = `
    <div class="ds-pitch-head"><strong data-role="title"></strong><span class="ds-pitch-target" data-role="target"></span></div>
    <div class="ds-pitch-row"><span class="ds-pitch-label" data-role="accidentals-label"></span><span class="ds-pitch-buttons" data-role="accidentals"></span></div>
    <div class="ds-pitch-row"><span class="ds-pitch-label" data-role="ottava-label"></span><span class="ds-pitch-buttons" data-role="ottava"></span></div>`;
  const makeButton = (id: string, onClick: () => void): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ds-pitch-btn';
    button.dataset.pitchButton = id;
    button.addEventListener('click', onClick);
    return button;
  };
  const accidentalButtons = new Map<AccidentalKind, HTMLButtonElement>();
  const ottavaButtons = new Map<OttavaKind, HTMLButtonElement>();
  const accidentalsEl = element.querySelector('[data-role="accidentals"]') as HTMLElement;
  for (const kind of ACCIDENTAL_KINDS) {
    const button = makeButton(`accidental:${kind}`, () => toggleAccidental(api, kind));
    accidentalButtons.set(kind, button);
    accidentalsEl.appendChild(button);
  }
  const ottavaEl = element.querySelector('[data-role="ottava"]') as HTMLElement;
  for (const kind of OTTAVA_KINDS) {
    const button = makeButton(`ottava:${kind}`, () => toggleOttava(api, kind));
    ottavaButtons.set(kind, button);
    ottavaEl.appendChild(button);
  }
  const clearButton = makeButton('clear', () => clearMarks(api));

  const update = (currentApi: EditorExtensionApi): void => {
    const labels = labelsFor(currentApi);
    const score = currentApi.getScore();
    const targets = selectionTargets(score, currentApi.getSelection(), currentApi.getActiveNoteIndex());
    const data = targets.map((index) => readNoteData(score.tracks[0]?.notes[index]));
    (element.querySelector('[data-role="title"]') as HTMLElement).textContent = labels.panelTitle;
    (element.querySelector('[data-role="target"]') as HTMLElement).textContent =
      targets.length === 0 ? labels.none : labels.selection(targets.length, targets[0], targets[targets.length - 1]);
    (element.querySelector('[data-role="accidentals-label"]') as HTMLElement).textContent = labels.accidentals;
    (element.querySelector('[data-role="ottava-label"]') as HTMLElement).textContent = labels.ottava;
    for (const [kind, button] of accidentalButtons) {
      button.textContent = labels[kind];
      button.title = labels[kind];
      button.disabled = targets.length === 0;
      button.setAttribute('aria-pressed', String(targets.length > 0 && data.every((item) => item.accidental === kind)));
    }
    for (const [kind, button] of ottavaButtons) {
      button.textContent = labels[kind];
      button.title = labels[kind];
      button.disabled = targets.length === 0;
      button.setAttribute('aria-pressed', String(targets.length > 0 && data.every((item) => item.ottava === kind)));
    }
    clearButton.textContent = labels.clear;
    clearButton.title = labels.clear;
    clearButton.disabled = targets.length === 0;
    if (!clearButton.parentElement)
      (element.querySelector('[data-role="ottava"]') as HTMLElement).appendChild(clearButton);
  };
  return { element, update };
}

function renderOttava(context: RenderExtensionContext): string {
  const notes = context.score.tracks[0]?.notes ?? [];
  const boxes = context.notes;
  const measureByKey = new Map<string, MeasureBox>();
  for (const measure of context.measures) measureByKey.set(`${measure.systemIndex}:${measure.index}`, measure);
  const parts: string[] = [];
  const hasLyrics = notes.some((note) => !!note.lyric);
  let run: { kind: OttavaKind; boxes: NoteBox[] } | null = null;

  const flush = (): void => {
    if (!run || run.boxes.length === 0) {
      run = null;
      return;
    }
    const { kind, boxes: runBoxes } = run;
    const first = runBoxes[0];
    const last = runBoxes[runBoxes.length - 1];
    const measure = measureByKey.get(`${first.systemIndex}:${first.measureIndex}`);
    const rowTop = measure?.y ?? 0;
    const rowBottom = measure ? measure.y + measure.height : context.height;
    const staffView = context.view === 'staff';
    const above = kind === '8va' || kind === '15ma';
    let lineY: number;
    if (staffView) {
      lineY = above
        ? Math.max(rowTop + 18, Math.min(...runBoxes.map((box) => box.y)) - 28)
        : Math.min(Math.max(...runBoxes.map((box) => box.y)) + 26, rowBottom - 15);
    } else {
      lineY = above
        ? Math.max(rowTop + 18, Math.min(...runBoxes.map((box) => box.y)) - 44)
        : Math.min(Math.max(...runBoxes.map((box) => box.y)) + (hasLyrics ? 58 : 46), rowBottom - 14);
    }
    const x1 = first.x - 8;
    const x2 = last.x + 8;
    const hook = above ? 6 : -6;
    const color = 'var(--_ds-fg-soft)';
    const labelY = above ? lineY - 4 : lineY + 11;
    parts.push(
      `<g class="ds-pitch-ottava" data-ottava="${kind}">` +
        `<path d="M ${x1.toFixed(1)} ${(lineY + hook).toFixed(1)} L ${x1.toFixed(1)} ${lineY.toFixed(1)} L ${x2.toFixed(1)} ${lineY.toFixed(1)} L ${x2.toFixed(1)} ${(lineY - hook).toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<text x="${(x1 + 2).toFixed(1)}" y="${labelY.toFixed(1)}" font-size="10" font-weight="700" font-style="italic" fill="${color}">${kind}</text>` +
        `</g>`,
    );
    run = null;
  };

  for (const box of boxes) {
    const data = readNoteData(notes[box.index]);
    const kind = data.ottava;
    if (!kind) {
      flush();
      continue;
    }
    if (!run || run.kind !== kind || run.boxes[run.boxes.length - 1].systemIndex !== box.systemIndex) {
      flush();
      run = { kind, boxes: [box] };
    } else {
      run.boxes.push(box);
    }
  }
  flush();
  return parts.join('');
}

function playbackPitch(events: PlaybackEvent[], context: PlaybackContext): PlaybackEvent[] {
  const notes = (context.score.tracks[context.trackIndex] ?? context.score.tracks[0])?.notes ?? [];
  return events.map((event) => {
    const data = readNoteData(notes[event.noteIndex]);
    if (!data.ottava) return event;
    const offset = OTTAVA_OFFSET[data.ottava];
    const pitch = clamp(event.pitch + offset, 0, 127);
    if (pitch === event.pitch) return event;
    const shifted: PlaybackEvent = {
      ...event,
      noteIndices: [...event.noteIndices],
      pitch,
      endBeat: event.startBeat + event.durationBeats,
    };
    if (event.gracePitch !== undefined) {
      shifted.gracePitch = clamp(event.gracePitch + offset, 0, 127);
    }
    return shifted;
  });
}

function panelStyles(): string {
  return `
.ds-pitch-panel[hidden] { display: none; }
.ds-pitch-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--_ui-border, #dcd2c1);
  border-radius: 10px;
  background: var(--_ui-bg, #fffdf8);
  color: var(--_ui-fg, #211c16);
  font-family: inherit;
  font-size: 12px;
}
.ds-pitch-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.ds-pitch-head strong { font-weight: 700; }
.ds-pitch-target { color: var(--_ui-muted, #7a6f61); font-size: 11px; }
.ds-pitch-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ds-pitch-label { min-width: 64px; color: var(--_ui-muted, #7a6f61); font-weight: 600; }
.ds-pitch-buttons { display: flex; flex-wrap: wrap; gap: 4px; }
.ds-pitch-btn {
  appearance: none;
  border: 1px solid var(--duoscore-border, #dcd2c1);
  border-radius: 7px;
  background: var(--duoscore-surface-2, #ece4d6);
  color: var(--duoscore-fg, #211c16);
  font: inherit;
  font-size: 11.5px;
  padding: 4px 8px;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}
.ds-pitch-btn:hover:not(:disabled) { border-color: var(--duoscore-accent, #c2410c); }
.ds-pitch-btn[aria-pressed='true'] {
  background: var(--duoscore-accent, #c2410c);
  border-color: var(--duoscore-accent, #c2410c);
  color: var(--duoscore-accent-contrast, #fffaf5);
}
.ds-pitch-btn:disabled { opacity: 0.45; cursor: not-allowed; }
`;
}

export function createExtension(): EditorExtension {
  let open = false;
  let panelElement: HTMLElement | null = null;
  return {
    id: PLUGIN_ID,
    name: 'Pitch Marks',
    version: PLUGIN_VERSION,
    activate(api) {
      api.addStyles(panelStyles());
      const panel = buildPanel(api);
      panelElement = panel.element;
      const unregisterPanel = api.registerPanel({
        id: 'panel',
        mount(container) {
          container.appendChild(panel.element);
          panel.update(api);
          return () => {
            panel.element.remove();
            panelElement = null;
          };
        },
        update(api) {
          panel.update(api);
        },
      });
      panel.element.hidden = !open;
      api.registerToolbarAction({
        id: 'open',
        label: () => labelsFor(api).plugin,
        title: () => labelsFor(api).panelTitle,
        type: 'toggle',
        pressed: () => open,
        onActivate: () => {
          open = !open;
          if (panelElement) panelElement.hidden = !open;
          api.refresh();
        },
      });
      return () => {
        unregisterPanel();
        panelElement = null;
      };
    },
    render: renderOttava,
    playback: playbackPitch,
  };
}

export default createExtension;
