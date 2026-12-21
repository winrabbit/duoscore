import type { Note, Score, Selection, ViewMode } from '@duoscore/core';
import type { EditorExtension, EditorExtensionApi } from '@duoscore/editor';
import type { MeasureBox, NoteBox, RenderExtensionContext } from '@duoscore/render';

export const PLUGIN_ID = 'duoscore.ornaments';
export const PLUGIN_VERSION = 1;

export type ArticulationKind = 'staccato' | 'tenuto' | 'accent' | 'marcato';
export type OrnamentKind = 'trill' | 'mordent' | 'turn';

export interface OrnamentNoteData {
  articulations?: ArticulationKind[];
  ornament?: OrnamentKind;
  slurStart?: boolean;
  slurEnd?: boolean;
}

const ARTICULATIONS: ArticulationKind[] = ['staccato', 'tenuto', 'accent', 'marcato'];
const ORNAMENTS: OrnamentKind[] = ['trill', 'mordent', 'turn'];

const LABELS = {
  en: {
    plugin: 'Ornaments',
    panelTitle: 'Ornaments & Articulations',
    articulations: 'Articulations',
    ornaments: 'Ornaments',
    slurs: 'Slurs',
    slur: 'Slur',
    clear: 'Clear',
    none: 'Select a note or range',
    selection: (count: number, start: number, end: number) =>
      count === 1 ? `Note ${start + 1}` : `Notes ${start + 1}–${end + 1}`,
    staccato: 'Staccato',
    tenuto: 'Tenuto',
    accent: 'Accent',
    marcato: 'Marcato',
    trill: 'Trill',
    mordent: 'Mordent',
    turn: 'Turn',
  },
  zh: {
    plugin: '装饰音',
    panelTitle: '装饰音与演奏法记号',
    articulations: '演奏法',
    ornaments: '装饰音',
    slurs: '连线',
    slur: '连音线',
    clear: '清除记号',
    none: '请选择音符或范围',
    selection: (count: number, start: number, end: number) =>
      count === 1 ? `第 ${start + 1} 个音符` : `第 ${start + 1}–${end + 1} 个音符`,
    staccato: '断奏',
    tenuto: '保持音',
    accent: '重音',
    marcato: '强重音',
    trill: '颤音',
    mordent: '波音',
    turn: '回音',
  },
};

type Labels = (typeof LABELS)['en'];

function languageLabels(api: Pick<EditorExtensionApi, 'editor' | 'translate'>): Labels {
  return api.editor.getLanguage() === 'zh' ? LABELS.zh : LABELS.en;
}

function readNoteData(note: Note | undefined): OrnamentNoteData {
  const record = note?.extensions?.[PLUGIN_ID];
  if (!record || !record.data || typeof record.data !== 'object' || Array.isArray(record.data)) return {};
  const data = record.data as Record<string, unknown>;
  const result: OrnamentNoteData = {};
  if (Array.isArray(data.articulations)) {
    const articulations = data.articulations.filter(
      (item): item is ArticulationKind => typeof item === 'string' && (ARTICULATIONS as string[]).includes(item),
    );
    if (articulations.length > 0) result.articulations = Array.from(new Set(articulations));
  }
  if (typeof data.ornament === 'string' && (ORNAMENTS as string[]).includes(data.ornament)) {
    result.ornament = data.ornament as OrnamentKind;
  }
  if (data.slurStart === true) result.slurStart = true;
  if (data.slurEnd === true) result.slurEnd = true;
  return result;
}

function isEmptyData(data: OrnamentNoteData): boolean {
  return (!data.articulations || data.articulations.length === 0) && !data.ornament && !data.slurStart && !data.slurEnd;
}

function writeNoteData(note: Note, data: OrnamentNoteData): void {
  if (isEmptyData(data)) {
    if (note.extensions && PLUGIN_ID in note.extensions) {
      delete note.extensions[PLUGIN_ID];
      if (Object.keys(note.extensions).length === 0) delete note.extensions;
    }
    return;
  }
  const payload: Record<string, unknown> = {};
  if (data.articulations && data.articulations.length > 0) payload.articulations = [...data.articulations];
  if (data.ornament) payload.ornament = data.ornament;
  if (data.slurStart) payload.slurStart = true;
  if (data.slurEnd) payload.slurEnd = true;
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

function toggleArticulation(api: EditorExtensionApi, kind: ArticulationKind): void {
  api.updateScore(`Toggle ${kind}`, (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    const allHave = targets.every((index) => readNoteData(notes[index]).articulations?.includes(kind));
    for (const index of targets) {
      const data = readNoteData(notes[index]);
      const set = new Set(data.articulations ?? []);
      if (allHave) set.delete(kind);
      else set.add(kind);
      data.articulations = ARTICULATIONS.filter((item) => set.has(item));
      writeNoteData(notes[index], data);
    }
  });
}

function toggleOrnament(api: EditorExtensionApi, kind: OrnamentKind): void {
  api.updateScore(`Toggle ${kind}`, (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length === 0) return;
    const allHave = targets.every((index) => readNoteData(notes[index]).ornament === kind);
    for (const index of targets) {
      const data = readNoteData(notes[index]);
      if (allHave || data.ornament === kind) delete data.ornament;
      else data.ornament = kind;
      writeNoteData(notes[index], data);
    }
  });
}

function toggleSlur(api: EditorExtensionApi): void {
  api.updateScore('Toggle slur', (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    const targets = selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex());
    if (targets.length < 2) return;
    const first = targets[0];
    const last = targets[targets.length - 1];
    const firstData = readNoteData(notes[first]);
    const lastData = readNoteData(notes[last]);
    const removing = !!firstData.slurStart && !!lastData.slurEnd;
    for (const index of targets) {
      const data = readNoteData(notes[index]);
      delete data.slurStart;
      delete data.slurEnd;
      writeNoteData(notes[index], data);
    }
    if (!removing) {
      const a = readNoteData(notes[first]);
      a.slurStart = true;
      writeNoteData(notes[first], a);
      const b = readNoteData(notes[last]);
      b.slurEnd = true;
      writeNoteData(notes[last], b);
    }
  });
}

function clearMarks(api: EditorExtensionApi): void {
  api.updateScore('Clear ornament marks', (draft) => {
    const notes = draft.tracks[0]?.notes ?? [];
    for (const index of selectionTargets(draft, api.getSelection(), api.getActiveNoteIndex())) {
      writeNoteData(notes[index], {});
    }
  });
}

function buildPanel(api: EditorExtensionApi): { element: HTMLElement; update: (api: EditorExtensionApi) => void } {
  const element = document.createElement('div');
  element.className = 'ds-orn-panel';
  element.innerHTML = `
    <div class="ds-orn-head"><strong data-role="title"></strong><span class="ds-orn-target" data-role="target"></span></div>
    <div class="ds-orn-row"><span class="ds-orn-label" data-role="articulations-label"></span><span class="ds-orn-buttons" data-role="articulations"></span></div>
    <div class="ds-orn-row"><span class="ds-orn-label" data-role="ornaments-label"></span><span class="ds-orn-buttons" data-role="ornaments"></span></div>
    <div class="ds-orn-row"><span class="ds-orn-label" data-role="slurs-label"></span><span class="ds-orn-buttons" data-role="slurs"></span></div>`;

  const makeButton = (id: string, onClick: () => void): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ds-orn-btn';
    button.dataset.ornButton = id;
    button.addEventListener('click', onClick);
    return button;
  };
  const articulationButtons = new Map<ArticulationKind, HTMLButtonElement>();
  const ornamentButtons = new Map<OrnamentKind, HTMLButtonElement>();
  const articulationsEl = element.querySelector('[data-role="articulations"]') as HTMLElement;
  for (const kind of ARTICULATIONS) {
    const button = makeButton(`articulation:${kind}`, () => toggleArticulation(api, kind));
    articulationButtons.set(kind, button);
    articulationsEl.appendChild(button);
  }
  const ornamentsEl = element.querySelector('[data-role="ornaments"]') as HTMLElement;
  for (const kind of ORNAMENTS) {
    const button = makeButton(`ornament:${kind}`, () => toggleOrnament(api, kind));
    ornamentButtons.set(kind, button);
    ornamentsEl.appendChild(button);
  }
  const slursEl = element.querySelector('[data-role="slurs"]') as HTMLElement;
  const slurButton = makeButton('slur', () => toggleSlur(api));
  const clearButton = makeButton('clear', () => clearMarks(api));
  slursEl.appendChild(slurButton);
  slursEl.appendChild(clearButton);

  const update = (currentApi: EditorExtensionApi): void => {
    const labels = languageLabels(currentApi);
    const score = currentApi.getScore();
    const targets = selectionTargets(score, currentApi.getSelection(), currentApi.getActiveNoteIndex());
    const data = targets.map((index) => readNoteData(score.tracks[0]?.notes[index]));
    (element.querySelector('[data-role="title"]') as HTMLElement).textContent = labels.panelTitle;
    (element.querySelector('[data-role="target"]') as HTMLElement).textContent =
      targets.length === 0 ? labels.none : labels.selection(targets.length, targets[0], targets[targets.length - 1]);
    (element.querySelector('[data-role="articulations-label"]') as HTMLElement).textContent = labels.articulations;
    (element.querySelector('[data-role="ornaments-label"]') as HTMLElement).textContent = labels.ornaments;
    (element.querySelector('[data-role="slurs-label"]') as HTMLElement).textContent = labels.slurs;
    for (const [kind, button] of articulationButtons) {
      button.textContent = labels[kind];
      button.title = labels[kind];
      button.disabled = targets.length === 0;
      button.setAttribute(
        'aria-pressed',
        String(targets.length > 0 && data.every((item) => item.articulations?.includes(kind))),
      );
    }
    for (const [kind, button] of ornamentButtons) {
      button.textContent = labels[kind];
      button.title = labels[kind];
      button.disabled = targets.length === 0;
      button.setAttribute('aria-pressed', String(targets.length > 0 && data.every((item) => item.ornament === kind)));
    }
    const hasSlur = targets.length >= 2 && !!data[0].slurStart && !!data[data.length - 1].slurEnd;
    slurButton.textContent = labels.slur;
    slurButton.title = labels.slur;
    slurButton.disabled = targets.length < 2;
    slurButton.setAttribute('aria-pressed', String(hasSlur));
    clearButton.textContent = labels.clear;
    clearButton.disabled = targets.length === 0;
  };

  return { element, update };
}

const ORNAMENT_LABELS_EN: Record<OrnamentKind, string> = {
  trill: 'tr',
  mordent: '∿',
  turn: '∽',
};

function articulationMarkup(kind: ArticulationKind, x: number, y: number): string {
  const color = 'var(--_ds-fg)';
  if (kind === 'staccato') {
    return `<circle class="ds-orn-articulation" data-ornament="${kind}" cx="${x.toFixed(1)}" cy="${y.toFixed(
      1,
    )}" r="2.1" fill="${color}"/>`;
  }
  if (kind === 'tenuto') {
    return `<line class="ds-orn-articulation" data-ornament="${kind}" x1="${(x - 4.5).toFixed(1)}" y1="${y.toFixed(
      1,
    )}" x2="${(x + 4.5).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  if (kind === 'accent') {
    return `<path class="ds-orn-articulation" data-ornament="${kind}" d="M ${(x - 5).toFixed(1)} ${(y - 4).toFixed(
      1,
    )} L ${(x + 5).toFixed(1)} ${y.toFixed(1)} L ${(x - 5).toFixed(1)} ${(y + 4).toFixed(
      1,
    )}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<path class="ds-orn-articulation" data-ornament="${kind}" d="M ${(x - 5).toFixed(1)} ${(y + 4).toFixed(
    1,
  )} L ${x.toFixed(1)} ${(y - 5).toFixed(1)} L ${(x + 5).toFixed(1)} ${(y + 4).toFixed(
    1,
  )}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function ornamentMarkup(kind: OrnamentKind, x: number, y: number): string {
  const color = 'var(--_ds-accent)';
  if (kind === 'trill') {
    return `<g class="ds-orn-ornament" data-ornament="${kind}"><text x="${(x - 9).toFixed(
      1,
    )}" y="${y.toFixed(1)}" font-size="10" font-weight="700" fill="${color}">${ORNAMENT_LABELS_EN.trill}</text><path d="M ${(
      x + 1
    ).toFixed(
      1,
    )} ${(y - 3).toFixed(1)} q 2.5 -3 5 0 t 5 0" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/></g>`;
  }
  if (kind === 'mordent') {
    return `<g class="ds-orn-ornament" data-ornament="${kind}"><text x="${(x - 4).toFixed(
      1,
    )}" y="${y.toFixed(1)}" font-size="14" font-weight="700" fill="${color}">${ORNAMENT_LABELS_EN.mordent}</text></g>`;
  }
  return `<g class="ds-orn-ornament" data-ornament="${kind}"><text x="${(x - 5).toFixed(
    1,
  )}" y="${y.toFixed(1)}" font-size="15" font-weight="700" fill="${color}">${ORNAMENT_LABELS_EN.turn}</text></g>`;
}

function renderOverlay(context: RenderExtensionContext): string {
  const view: ViewMode = context.view;
  const notes = context.score.tracks[0]?.notes ?? [];
  const boxByIndex = new Map<number, NoteBox>();
  for (const box of context.notes) boxByIndex.set(box.index, box);
  const measureByKey = new Map<string, MeasureBox>();
  for (const measure of context.measures) measureByKey.set(`${measure.systemIndex}:${measure.index}`, measure);
  const parts: string[] = [];
  const color = 'var(--_ds-accent)';

  const measureOf = (box: NoteBox): MeasureBox | undefined =>
    measureByKey.get(`${box.systemIndex}:${box.measureIndex}`);

  for (const box of context.notes) {
    const data = readNoteData(notes[box.index]);
    if (isEmptyData(data)) continue;
    const measure = measureOf(box);

    if (view === 'staff') {
      const baseY = Math.max(box.y - 15, (measure?.y ?? 0) + 8);
      data.articulations?.forEach((kind, index) => {
        parts.push(articulationMarkup(kind, box.x, baseY - index * 8));
      });
      if (data.ornament) {
        parts.push(ornamentMarkup(data.ornament, box.x, baseY - (data.articulations?.length ?? 0) * 8 - 9));
      }
    } else {
      const rowTop = measure?.y ?? 0;
      const baseY = Math.max(rowTop + 14, box.y - 48);
      data.articulations?.forEach((kind, index) => {
        parts.push(articulationMarkup(kind, box.x, Math.max(rowTop + 12, baseY - index * 7)));
      });
      if (data.ornament) {
        parts.push(
          ornamentMarkup(
            data.ornament,
            box.x,
            Math.max(rowTop + 12, baseY - (data.articulations?.length ?? 0) * 7 - 6),
          ),
        );
      }
    }
  }

  // Slur curves connect a note with slurStart to the next note carrying slurEnd.
  let openSlur: NoteBox | null = null;
  for (const box of context.notes) {
    const data = readNoteData(notes[box.index]);
    if (data.slurStart) openSlur = box;
    if (data.slurEnd && openSlur && openSlur.index !== box.index) {
      const start = openSlur;
      const end = box;
      const startOffset = view === 'staff' ? 25 : 54;
      const endOffset = view === 'staff' ? 25 : 54;
      const yStart = start.y - startOffset;
      const yEnd = end.y - endOffset;
      if (start.systemIndex === end.systemIndex) {
        const startMeasure = measureOf(start);
        const minY = view === 'jianpu' ? (startMeasure?.y ?? 0) + 14 : -Infinity;
        const y = Math.max(Math.min(yStart, yEnd), minY);
        const mid = (start.x + end.x) / 2;
        const lift = view === 'staff' ? 10 : 8;
        parts.push(
          `<path class="ds-orn-slur" d="M ${(start.x + 3).toFixed(1)} ${y.toFixed(1)} Q ${mid.toFixed(1)} ${(
            y - lift
          ).toFixed(
            1,
          )} ${(end.x - 3).toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`,
        );
      } else {
        const startSystemMeasures = context.measures.filter((measure) => measure.systemIndex === start.systemIndex);
        const endSystemMeasures = context.measures.filter((measure) => measure.systemIndex === end.systemIndex);
        const startRight = startSystemMeasures.length
          ? Math.max(...startSystemMeasures.map((measure) => measure.x + measure.width))
          : start.x + 30;
        const endLeft = endSystemMeasures.length
          ? Math.min(...endSystemMeasures.map((measure) => measure.x))
          : end.x - 30;
        parts.push(
          `<path class="ds-orn-slur" d="M ${(start.x + 3).toFixed(1)} ${yStart.toFixed(1)} Q ${(
            (start.x + startRight) /
            2
          ).toFixed(
            1,
          )} ${(yStart - 9).toFixed(1)} ${(startRight - 4).toFixed(1)} ${yStart.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`,
        );
        parts.push(
          `<path class="ds-orn-slur" d="M ${(endLeft + 4).toFixed(1)} ${yEnd.toFixed(1)} Q ${(
            (endLeft + end.x) /
            2
          ).toFixed(
            1,
          )} ${(yEnd - 9).toFixed(1)} ${(end.x - 3).toFixed(1)} ${yEnd.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`,
        );
      }
      openSlur = null;
    }
  }

  if (parts.length === 0) return '';
  return `<g class="ds-ornaments-overlay">${parts.join('')}</g>`;
}

function panelStyles(): string {
  return `
.ds-orn-panel[hidden] {
  display: none;
}
.ds-orn-panel {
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
.ds-orn-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.ds-orn-title { font-weight: 700; }
.ds-orn-target { color: var(--_ui-muted, #7a6f61); font-size: 11px; }
.ds-orn-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ds-orn-label { min-width: 64px; color: var(--_ui-muted, #7a6f61); font-weight: 600; }
.ds-orn-buttons { display: flex; flex-wrap: wrap; gap: 4px; }
.ds-orn-btn {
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
.ds-orn-btn:hover:not(:disabled) { border-color: var(--duoscore-accent, #c2410c); }
.ds-orn-btn[aria-pressed='true'] {
  background: var(--duoscore-accent, #c2410c);
  border-color: var(--duoscore-accent, #c2410c);
  color: var(--duoscore-accent-contrast, #fffaf5);
}
.ds-orn-btn:disabled { opacity: 0.45; cursor: not-allowed; }
`;
}

export function createExtension(): EditorExtension {
  let open = true;
  let panelElement: HTMLElement | null = null;

  return {
    id: PLUGIN_ID,
    name: 'Ornaments & Articulations',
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
        label: () => languageLabels(api).plugin,
        title: () => languageLabels(api).panelTitle,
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
  };
}

export default createExtension;
