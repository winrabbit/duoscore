import type { Note, Score, Selection } from '@duoscore/core';
import type { EditorExtension, EditorExtensionApi } from '@duoscore/editor';
import type { PlaybackContext, PlaybackEvent } from '@duoscore/player';
import type { MeasureBox, NoteBox, RenderExtensionContext } from '@duoscore/render';

export const PLUGIN_ID = 'duoscore.duration';
export const PLUGIN_VERSION = 1;

export type TremoloLevel = 1 | 2 | 3;

export interface DurationNoteData {
  doubleDot?: boolean;
  fermata?: boolean;
  tremolo?: TremoloLevel;
}

const BASE_DURATIONS = [4, 2, 1, 0.5, 0.25, 0.125, 0.0625];
const EPSILON = 1e-6;
const TREMOLO_LEVELS: TremoloLevel[] = [1, 2, 3];

const LABELS = {
  en: {
    plugin: 'Duration',
    panelTitle: 'Duration Marks',
    dots: 'Duration & tie',
    doubleDot: 'Double dot',
    tie: 'Tie',
    holding: 'Hold',
    fermata: 'Fermata',
    tremolo: 'Tremolo',
    tremolo1: '1 slash',
    tremolo2: '2 slashes',
    tremolo3: '3 slashes',
    clear: 'Clear duration marks',
    none: 'Select a note or range',
    selection: (count: number, start: number, end: number) =>
      count === 1 ? `Note ${start + 1}` : `Notes ${start + 1}–${end + 1}`,
  },
  zh: {
    plugin: '时值',
    panelTitle: '时值类记号',
    dots: '附点与延音',
    doubleDot: '复附点',
    tie: '延音线',
    holding: '延长',
    fermata: '延长记号',
    tremolo: '震音',
    tremolo1: '1 道',
    tremolo2: '2 道',
    tremolo3: '3 道',
    clear: '清除时值记号',
    none: '请选择音符或范围',
    selection: (count: number, start: number, end: number) =>
      count === 1 ? `第 ${start + 1} 个音符` : `第 ${start + 1}–${end + 1} 个音符`,
  },
} as const;

function labelsFor(api: EditorExtensionApi) {
  return api.editor.getLanguage() === 'zh' ? LABELS.zh : LABELS.en;
}

function readNoteData(note: Note | undefined): DurationNoteData {
  const record = note?.extensions?.[PLUGIN_ID];
  if (!record || !record.data || typeof record.data !== 'object' || Array.isArray(record.data)) return {};
  const data = record.data as Record<string, unknown>;
  const result: DurationNoteData = {};
  if (data.doubleDot === true) result.doubleDot = true;
  if (data.fermata === true) result.fermata = true;
  if (data.tremolo === 1 || data.tremolo === 2 || data.tremolo === 3) result.tremolo = data.tremolo;
  return result;
}

function writeNoteData(note: Note, data: DurationNoteData): void {
  if (!data.doubleDot && !data.fermata && !data.tremolo) {
    if (note.extensions && PLUGIN_ID in note.extensions) {
      delete note.extensions[PLUGIN_ID];
      if (Object.keys(note.extensions).length === 0) delete note.extensions;
    }
    return;
  }
  const payload: Record<string, unknown> = {};
  if (data.doubleDot) payload.doubleDot = true;
  if (data.fermata) payload.fermata = true;
  if (data.tremolo) payload.tremolo = data.tremolo;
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

function baseDurationOf(duration: number): number | null {
  for (const candidate of BASE_DURATIONS) {
    if (
      Math.abs(duration - candidate) < EPSILON ||
      Math.abs(duration - candidate * 1.5) < EPSILON ||
      Math.abs(duration - candidate * 1.75) < EPSILON
    ) {
      return candidate;
    }
  }
  return null;
}

function normalizeDurationValue(value: number): number {
  return Math.round(value * 64) / 64;
}

function toggleDoubleDot(api: EditorExtensionApi): void {
  api.updateScore('Toggle double dot', (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    const allHave = targets.every((index) => readNoteData(notes[index]).doubleDot === true);
    for (const index of targets) {
      const note = notes[index];
      const data = readNoteData(note);
      const base = baseDurationOf(note.duration) ?? note.duration;
      if (allHave || data.doubleDot) {
        note.duration = normalizeDurationValue(base);
        delete data.doubleDot;
      } else {
        note.duration = normalizeDurationValue(base * 1.75);
        data.doubleDot = true;
      }
      writeNoteData(note, data);
    }
  });
}

function toggleTie(api: EditorExtensionApi): void {
  api.updateScore('Toggle tie', (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    const allHave = targets.every((index) => notes[index].tie === true);
    for (const index of targets) {
      if (allHave) delete notes[index].tie;
      else notes[index].tie = true;
    }
  });
}

function toggleFermata(api: EditorExtensionApi): void {
  api.updateScore('Toggle fermata', (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    const allHave = targets.every((index) => readNoteData(notes[index]).fermata === true);
    for (const index of targets) {
      const data = readNoteData(notes[index]);
      if (allHave) delete data.fermata;
      else data.fermata = true;
      writeNoteData(notes[index], data);
    }
  });
}

function toggleTremolo(api: EditorExtensionApi, level: TremoloLevel): void {
  api.updateScore(`Toggle tremolo ${level}`, (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    const allHave = targets.every((index) => readNoteData(notes[index]).tremolo === level);
    for (const index of targets) {
      const data = readNoteData(notes[index]);
      if (allHave || data.tremolo === level) delete data.tremolo;
      else data.tremolo = level;
      writeNoteData(notes[index], data);
    }
  });
}

function clearMarks(api: EditorExtensionApi): void {
  api.updateScore('Clear duration marks', (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    for (const index of selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex())) {
      const note = notes[index];
      const data = readNoteData(note);
      if (data.doubleDot) {
        const base = baseDurationOf(note.duration);
        if (base !== null) note.duration = normalizeDurationValue(base);
      }
      delete note.tie;
      writeNoteData(note, {});
    }
  });
}

function buildPanel(api: EditorExtensionApi): { element: HTMLElement; update: (api: EditorExtensionApi) => void } {
  const element = document.createElement('div');
  element.className = 'ds-duration-panel';
  element.innerHTML = `
    <div class="ds-duration-head"><strong data-role="title"></strong><span class="ds-duration-target" data-role="target"></span></div>
    <div class="ds-duration-row"><span class="ds-duration-label" data-role="dots-label"></span><span class="ds-duration-buttons" data-role="dots"></span></div>
    <div class="ds-duration-row"><span class="ds-duration-label" data-role="holding-label"></span><span class="ds-duration-buttons" data-role="holding"></span></div>
    <div class="ds-duration-row"><span class="ds-duration-label" data-role="tremolo-label"></span><span class="ds-duration-buttons" data-role="tremolo"></span></div>`;
  const makeButton = (id: string, onClick: () => void): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ds-duration-btn';
    button.dataset.durationButton = id;
    button.addEventListener('click', onClick);
    return button;
  };
  const dotsEl = element.querySelector('[data-role="dots"]') as HTMLElement;
  const doubleDotButton = makeButton('double-dot', () => toggleDoubleDot(api));
  const tieButton = makeButton('tie', () => toggleTie(api));
  dotsEl.append(doubleDotButton, tieButton);
  const holdingEl = element.querySelector('[data-role="holding"]') as HTMLElement;
  const fermataButton = makeButton('fermata', () => toggleFermata(api));
  const clearButton = makeButton('clear', () => clearMarks(api));
  holdingEl.append(fermataButton, clearButton);
  const tremoloEl = element.querySelector('[data-role="tremolo"]') as HTMLElement;
  const tremoloButtons = new Map<TremoloLevel, HTMLButtonElement>();
  for (const level of TREMOLO_LEVELS) {
    const button = makeButton(`tremolo:${level}`, () => toggleTremolo(api, level));
    tremoloButtons.set(level, button);
    tremoloEl.appendChild(button);
  }

  const update = (currentApi: EditorExtensionApi): void => {
    const labels = labelsFor(currentApi);
    const score = currentApi.getScore();
    const targets = selectionTargets(score, currentApi.getSelection(), currentApi.getActiveNoteIndex());
    const notes = targets.map((index) => score.tracks[0]?.notes[index]);
    const data = notes.map((note) => readNoteData(note));
    (element.querySelector('[data-role="title"]') as HTMLElement).textContent = labels.panelTitle;
    (element.querySelector('[data-role="target"]') as HTMLElement).textContent =
      targets.length === 0 ? labels.none : labels.selection(targets.length, targets[0], targets[targets.length - 1]);
    (element.querySelector('[data-role="dots-label"]') as HTMLElement).textContent = labels.dots;
    (element.querySelector('[data-role="holding-label"]') as HTMLElement).textContent = labels.holding;
    (element.querySelector('[data-role="tremolo-label"]') as HTMLElement).textContent = labels.tremolo;
    doubleDotButton.textContent = labels.doubleDot;
    doubleDotButton.title = labels.doubleDot;
    doubleDotButton.disabled = targets.length === 0;
    doubleDotButton.setAttribute('aria-pressed', String(targets.length > 0 && data.every((item) => item.doubleDot)));
    tieButton.textContent = labels.tie;
    tieButton.title = labels.tie;
    tieButton.disabled = targets.length === 0;
    tieButton.setAttribute('aria-pressed', String(targets.length > 0 && notes.every((note) => note?.tie === true)));
    fermataButton.textContent = labels.fermata;
    fermataButton.title = labels.fermata;
    fermataButton.disabled = targets.length === 0;
    fermataButton.setAttribute('aria-pressed', String(targets.length > 0 && data.every((item) => item.fermata)));
    clearButton.textContent = labels.clear;
    clearButton.title = labels.clear;
    clearButton.disabled = targets.length === 0;
    for (const [level, button] of tremoloButtons) {
      const label = level === 1 ? labels.tremolo1 : level === 2 ? labels.tremolo2 : labels.tremolo3;
      button.textContent = label;
      button.title = `${labels.tremolo} ${label}`;
      button.disabled = targets.length === 0;
      button.setAttribute('aria-pressed', String(targets.length > 0 && data.every((item) => item.tremolo === level)));
    }
  };
  return { element, update };
}

function renderOverlay(context: RenderExtensionContext): string {
  const notes = context.score.tracks[0]?.notes ?? [];
  const boxByIndex = new Map<number, NoteBox>();
  for (const box of context.notes) boxByIndex.set(box.index, box);
  const measureByKey = new Map<string, MeasureBox>();
  for (const measure of context.measures) measureByKey.set(`${measure.systemIndex}:${measure.index}`, measure);
  const parts: string[] = [];
  const staffView = context.view === 'staff';
  const fg = 'var(--_ds-fg)';
  const accent = 'var(--_ds-accent)';

  for (const box of context.notes) {
    const data = readNoteData(notes[box.index]);
    if (!data.doubleDot && !data.fermata && !data.tremolo) continue;
    const measure = measureByKey.get(`${box.systemIndex}:${box.measureIndex}`);

    if (data.doubleDot) {
      const cy = staffView ? box.y : box.y - 6;
      const x1 = staffView ? box.x + 12 : box.x + 13;
      const x2 = x1 + (staffView ? 5.5 : 6.5);
      parts.push(
        `<g class="ds-dur-dots"><circle class="ds-dur-dot" cx="${x1.toFixed(1)}" cy="${cy.toFixed(
          1,
        )}" r="2" fill="${fg}"/><circle class="ds-dur-dot" cx="${x2.toFixed(1)}" cy="${cy.toFixed(
          1,
        )}" r="2" fill="${fg}"/></g>`,
      );
    }

    if (data.fermata) {
      let arcY: number;
      if (staffView) {
        arcY = Math.max(measure ? measure.y + 12 : 0, box.y - 32);
      } else {
        arcY = Math.max(measure ? measure.y + 16 : 0, box.y - 58);
      }
      parts.push(
        `<g class="ds-dur-fermata"><path d="M ${(box.x - 7).toFixed(1)} ${arcY.toFixed(
          1,
        )} Q ${box.x.toFixed(1)} ${(arcY - 8).toFixed(1)} ${(box.x + 7).toFixed(
          1,
        )} ${arcY.toFixed(1)}" fill="none" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/><circle cx="${box.x.toFixed(
          1,
        )}" cy="${(arcY - 0.5).toFixed(1)}" r="1.8" fill="${accent}"/></g>`,
      );
    }

    if (data.tremolo) {
      const baseX = staffView ? box.x + 5 : box.x + 8;
      const baseY = staffView ? box.y - 16 : box.y - 20;
      const lines: string[] = [];
      for (let i = 0; i < data.tremolo; i++) {
        const offset = i * 4.5;
        lines.push(
          `<line class="ds-dur-tremolo-line" x1="${(baseX + offset).toFixed(1)}" y1="${(baseY + 2).toFixed(
            1,
          )}" x2="${(baseX + offset + 4).toFixed(1)}" y2="${(baseY - 6).toFixed(
            1,
          )}" stroke="${fg}" stroke-width="1.7" stroke-linecap="round"/>`,
        );
      }
      parts.push(`<g class="ds-dur-tremolo" data-tremolo="${data.tremolo}">${lines.join('')}</g>`);
    }
  }
  return parts.join('');
}

function playbackDuration(events: PlaybackEvent[], context: PlaybackContext): PlaybackEvent[] {
  const notes = (context.score.tracks[context.trackIndex] ?? context.score.tracks[0])?.notes ?? [];
  const transformed: PlaybackEvent[] = [];
  for (const event of events) {
    const data = readNoteData(notes[event.noteIndex]);
    if (!data.fermata && !data.tremolo) {
      transformed.push(event);
      continue;
    }
    const durationBeats = data.fermata ? event.durationBeats * 1.5 : event.durationBeats;
    const base: PlaybackEvent = {
      ...event,
      noteIndices: [...event.noteIndices],
      durationBeats,
      endBeat: event.startBeat + durationBeats,
    };
    if (!data.tremolo) {
      transformed.push(base);
      continue;
    }
    const subdivision = data.tremolo === 1 ? 0.5 : data.tremolo === 2 ? 0.25 : 0.125;
    const count = Math.max(2, Math.round(durationBeats / subdivision));
    const actual = durationBeats / count;
    for (let i = 0; i < count; i++) {
      const piece: PlaybackEvent = {
        noteIndex: base.noteIndex,
        noteIndices: [...base.noteIndices],
        pitch: base.pitch,
        startBeat: base.startBeat + i * actual,
        durationBeats: actual * 0.9,
        endBeat: base.startBeat + (i + 1) * actual,
        velocity: base.velocity ?? 0.8,
      };
      if (i === 0 && base.gracePitch !== undefined) {
        piece.gracePitch = base.gracePitch;
        if (base.graceDurationBeats !== undefined) piece.graceDurationBeats = base.graceDurationBeats;
      }
      transformed.push(piece);
    }
  }
  return transformed.sort((a, b) => a.startBeat - b.startBeat || a.noteIndex - b.noteIndex);
}

function panelStyles(): string {
  return `
.ds-duration-panel[hidden] { display: none; }
.ds-duration-panel {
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
.ds-duration-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.ds-duration-head strong { font-weight: 700; }
.ds-duration-target { color: var(--_ui-muted, #7a6f61); font-size: 11px; }
.ds-duration-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ds-duration-label { min-width: 72px; color: var(--_ui-muted, #7a6f61); font-weight: 600; }
.ds-duration-buttons { display: flex; flex-wrap: wrap; gap: 4px; }
.ds-duration-btn {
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
.ds-duration-btn:hover:not(:disabled) { border-color: var(--duoscore-accent, #c2410c); }
.ds-duration-btn[aria-pressed='true'] {
  background: var(--duoscore-accent, #c2410c);
  border-color: var(--duoscore-accent, #c2410c);
  color: var(--duoscore-accent-contrast, #fffaf5);
}
.ds-duration-btn:disabled { opacity: 0.45; cursor: not-allowed; }
`;
}

export function createExtension(): EditorExtension {
  let open = false;
  let panelElement: HTMLElement | null = null;
  return {
    id: PLUGIN_ID,
    name: 'Duration Marks',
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
    render: renderOverlay,
    playback: playbackDuration,
  };
}

export default createExtension;
