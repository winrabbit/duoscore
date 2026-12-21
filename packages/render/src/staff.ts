import {
  MAJOR_SCALE,
  REST,
  getDurationDisplay,
  keyName,
  measureCapacity,
  normalizeKey,
  selectionIndices,
  splitMeasures,
  type Measure,
  type MeasureNote,
  type Note,
  type NoteAccidental,
  type NoteSpelling,
  type Score,
} from '@duoscore/core';
import type { MeasureBox, NoteBox, RenderLayout, RenderOptions, RenderedScore } from './types';
import {
  DEFAULT_PADDING,
  DEFAULT_WIDTH,
  MUSIC_FONT_STACK,
  escapeXml,
  estimateTextWidth,
  renderExtensionLayers,
  renderHeader,
  renderStyle,
  renderWatermark,
  svgOpenTag,
} from './svg';

const STAFF_SPACING = 8;
const STAFF_HEIGHT = STAFF_SPACING * 4;
const CLEF_WIDTH = 34;
const NOTE_X_PADDING = 10;
const STAFF_TOP_OFFSET = 24;
const LYRIC_OFFSET = 66;

interface StaffMeasureLayout {
  measure: Measure;
  intrinsicWidth: number;
  width: number;
  x: number;
  cells: { measureNote: MeasureNote; intrinsicWidth: number }[];
}

interface StaffRow {
  measures: StaffMeasureLayout[];
  hasLyrics: boolean;
  top: number;
  height: number;
  staffTop: number;
  staffBottom: number;
  contentStartX: number;
  rightX: number;
  systemIndex: number;
}

interface PositionedStaffGrace {
  x: number;
  y: number;
  stepIndex: number;
  accidental: '#' | 'b' | '';
}

interface PositionedStaffNote {
  index: number;
  note: Note;
  x: number;
  y: number;
  grace: PositionedStaffGrace | null;
  cellWidth: number;
  systemIndex: number;
  measureIndex: number;
  offset: number;
  startBeat: number;
  staffTop: number;
  staffBottom: number;
  lyricY: number;
  display: ReturnType<typeof getDurationDisplay>;
  stepIndex: number;
  accidental: NoteAccidental;
  isRest: boolean;
  openHead: boolean;
  noStem: boolean;
  stemUp: boolean;
  stemX: number;
  stemY: number;
}

const SHARP_LETTERS = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const SHARP_ALTER = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const FLAT_LETTERS = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
const FLAT_ALTER = [0, -1, 0, -1, 0, 0, -1, 0, -1, 0, -1, 0];

const SHARP_KEY_COUNTS: Record<number, number> = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 1: 7 };
const FLAT_KEY_COUNTS: Record<number, number> = { 5: 1, 10: 2, 3: 3, 8: 4 };

const SHARP_POSITIONS = [0, 12, -4, 8, 20, 4, 16];
const FLAT_POSITIONS = [16, 4, 20, 8, 24, 12, 28];

function isFlatKey(key: number): boolean {
  return FLAT_KEY_COUNTS[normalizeKey(key)] !== undefined;
}

function keySignatureCount(key: number): number {
  const k = normalizeKey(key);
  return SHARP_KEY_COUNTS[k] ?? FLAT_KEY_COUNTS[k] ?? 0;
}

function keySignatureWidth(key: number): number {
  const count = keySignatureCount(key);
  return count > 0 ? 8 + count * 7 : 0;
}

function beamGroupSize(timeSignature: [number, number]): number {
  const [num, den] = timeSignature;
  if (den === 8 && num % 3 === 0) return (4 / den) * 3;
  return 4 / den;
}

function cellWidthFor(note: Note, showLyrics: boolean): number {
  const lyricWidth = showLyrics && note.lyric ? estimateTextWidth(note.lyric, 12.5) + 12 : 0;
  const display = getDurationDisplay(note.duration);
  const base = display.base >= 2 ? 32 : 28;
  return Math.max(base, lyricWidth) + (note.grace ? 16 : 0);
}

function packRows(
  measures: Measure[],
  score: Score,
  contentWidth: number,
  showLyrics: boolean,
): StaffMeasureLayout[][] {
  const layouts: StaffMeasureLayout[] = measures.map((measure) => {
    const cells = measure.notes.map((measureNote) => ({
      measureNote,
      intrinsicWidth: cellWidthFor(measureNote.note, showLyrics),
    }));
    const inner = cells.reduce((sum, c) => sum + c.intrinsicWidth, 0);
    return {
      measure,
      intrinsicWidth: Math.max(88, inner + NOTE_X_PADDING * 2),
      width: 0,
      x: 0,
      cells,
    };
  });

  if (layouts.length === 0) {
    const capacity = measureCapacity(score.timeSignature);
    layouts.push({
      measure: { index: 0, capacity, notes: [], startBeat: 0, endBeat: capacity },
      intrinsicWidth: Math.min(220, Math.max(88, contentWidth)),
      width: 0,
      x: 0,
      cells: [],
    });
  }

  const rows: StaffMeasureLayout[][] = [];
  let current: StaffMeasureLayout[] = [];
  let currentWidth = 0;
  for (const layout of layouts) {
    if (current.length > 0 && currentWidth + layout.intrinsicWidth > contentWidth) {
      rows.push(current);
      current = [];
      currentWidth = 0;
    }
    current.push(layout);
    currentWidth += layout.intrinsicWidth;
  }
  if (current.length > 0) rows.push(current);
  return rows;
}

const STEP_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

function spellingPitchInfo(spelling: NoteSpelling, key: number): { stepIndex: number; accidental: NoteAccidental } {
  const tonicLetter = STEP_LETTERS.indexOf(keyName(key)[0] as (typeof STEP_LETTERS)[number]);
  const degreeIndex = Math.min(6, Math.max(0, spelling.degree - 1));
  const letterIndex = (Math.max(0, tonicLetter) + degreeIndex) % 7;
  const k = normalizeKey(key);
  const naturalPitch = 60 + k + MAJOR_SCALE[degreeIndex] + spelling.octave * 12;
  const octave = Math.floor(naturalPitch / 12) - 1;
  return { stepIndex: octave * 7 + letterIndex, accidental: spelling.accidental };
}

function staffPitchInfo(pitch: number, key: number): { stepIndex: number; accidental: '#' | 'b' | '' } {
  const pc = ((pitch % 12) + 12) % 12;
  const octave = Math.floor(pitch / 12) - 1;
  const flat = isFlatKey(key);
  const letterIndex = flat ? FLAT_LETTERS[pc] : SHARP_LETTERS[pc];
  const alter = flat ? FLAT_ALTER[pc] : SHARP_ALTER[pc];
  const stepIndex = octave * 7 + letterIndex;
  const k = normalizeKey(key);
  const scalePcs = new Set(MAJOR_SCALE.map((semi) => (k + semi) % 12));
  const inKey = scalePcs.has(pc);
  let accidental: '#' | 'b' | '' = '';
  if (!inKey && alter !== 0) accidental = flat ? 'b' : '#';
  return { stepIndex, accidental };
}

export function layoutStaff(score: Score, options: RenderOptions = {}): RenderLayout {
  const width = Math.max(360, Math.round(options.width ?? DEFAULT_WIDTH));
  const padding = options.padding ?? DEFAULT_PADDING;
  const showLyrics = options.showLyrics !== false;
  const availableWidth = Math.max(200, width - padding * 2);
  const key = normalizeKey(score.key);
  const ksWidth = keySignatureWidth(key);
  const prefixWidth = CLEF_WIDTH + ksWidth + 26;
  const contentWidth = Math.max(120, availableWidth - prefixWidth);
  const header = renderHeader(score, width, padding, options, 'staff');
  const notes = score.tracks[0]?.notes ?? [];
  const measures = splitMeasures(notes, measureCapacity(score.timeSignature));
  const rawRows = packRows(measures, score, contentWidth, showLyrics);

  const rows: StaffRow[] = [];
  const hasExtensions = (options.extensions?.length ?? 0) > 0;
  const extensionTop = hasExtensions ? 16 : 0;
  const extensionBottom = hasExtensions ? 14 : 0;
  let cursorTop = header.height + 4;
  const totalRows = rawRows.length;

  rawRows.forEach((rowMeasures, rowIndex) => {
    const intrinsicSum = rowMeasures.reduce((sum, m) => sum + m.intrinsicWidth, 0);
    const isLast = rowIndex === totalRows - 1;
    let scale = contentWidth / Math.max(1, intrinsicSum);
    if (intrinsicSum > contentWidth) scale = contentWidth / intrinsicSum;
    else if (isLast && rowMeasures.length === 1 && scale > 1.45) scale = 1.45;

    const contentStartX = padding + prefixWidth;
    let x = contentStartX;
    for (const measureLayout of rowMeasures) {
      measureLayout.width = measureLayout.intrinsicWidth * scale;
      measureLayout.x = x;
      x += measureLayout.width;
    }
    const rightX = x;
    const hasLyrics = showLyrics && rowMeasures.some((m) => m.measure.notes.some((n) => !!n.note.lyric));
    const staffTop = cursorTop + extensionTop + STAFF_TOP_OFFSET;
    const staffBottom = staffTop + STAFF_HEIGHT;
    const height = (hasLyrics ? 104 : 78) + extensionTop + extensionBottom;
    rows.push({
      measures: rowMeasures,
      hasLyrics,
      top: cursorTop,
      height,
      staffTop,
      staffBottom,
      contentStartX,
      rightX,
      systemIndex: rowIndex,
    });
    cursorTop += height;
  });

  const height = Math.max(150, Math.round(cursorTop + 18));
  const measureBoxes: MeasureBox[] = [];
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    for (const measureLayout of row.measures) {
      measureBoxes.push({
        index: measureLayout.measure.index,
        x: measureLayout.x,
        y: row.top,
        width: measureLayout.width,
        height: row.height,
        systemIndex: rowIndex,
        startBeat: measureLayout.measure.startBeat,
        endBeat: measureLayout.measure.endBeat,
      });
    }
  }
  const positioned: PositionedStaffNote[] = [];
  const noteBoxes: NoteBox[] = [];

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    for (const measureLayout of row.measures) {
      const { measure, cells, width: mWidth, x: mX } = measureLayout;
      const intrinsic = Math.max(
        1,
        cells.reduce((sum, c) => sum + c.intrinsicWidth, 0),
      );
      const innerWidth = Math.max(1, mWidth - NOTE_X_PADDING * 2);
      const scale = innerWidth / intrinsic;
      let cursorX = mX + NOTE_X_PADDING;
      for (const cell of cells) {
        const scaledCell = cell.intrinsicWidth * scale;
        const { note, index } = cell.measureNote;
        const graceSpan = note.grace ? 16 * scale : 0;
        const mainSpan = Math.max(10, scaledCell - graceSpan);
        const x = cursorX + graceSpan + mainSpan / 2;
        const graceX = cursorX + graceSpan / 2;
        cursorX += scaledCell;
        const display = getDurationDisplay(note.duration);
        const isRest = note.pitch === REST;
        const pitchInfo = isRest
          ? null
          : note.spelling
            ? spellingPitchInfo(note.spelling, key)
            : staffPitchInfo(note.pitch, key);
        const stepIndex = pitchInfo?.stepIndex ?? 34;
        const y = row.staffBottom - (stepIndex - 30) * (STAFF_SPACING / 2);
        const graceInfo = note.grace ? staffPitchInfo(note.grace.pitch, key) : null;
        const graceStep = graceInfo?.stepIndex ?? stepIndex;
        const graceY = row.staffBottom - (graceStep - 30) * (STAFF_SPACING / 2);
        const stemUp = stepIndex >= 34;
        const openHead = display.base >= 2;
        const noStem = display.base >= 4 || isRest;
        const stemX = x + (stemUp ? 4.7 : -4.7);
        const stemY = y + (stemUp ? -28 : 28);
        positioned.push({
          index,
          note,
          x,
          y,
          grace: graceInfo ? { x: graceX, y: graceY, stepIndex: graceStep, accidental: graceInfo.accidental } : null,
          cellWidth: Math.max(22, scaledCell),
          systemIndex: rowIndex,
          measureIndex: measure.index,
          offset: cell.measureNote.offset,
          startBeat: cell.measureNote.startBeat,
          staffTop: row.staffTop,
          staffBottom: row.staffBottom,
          lyricY: row.staffTop + LYRIC_OFFSET + 10,
          display,
          stepIndex,
          accidental: pitchInfo?.accidental ?? '',
          isRest,
          openHead,
          noStem,
          stemUp,
          stemX,
          stemY,
        });
        noteBoxes.push({ index, x, y, measureIndex: measure.index, systemIndex: rowIndex });
      }
    }
  }

  const positionByIndex = new Map<number, PositionedStaffNote>();
  for (const p of positioned) positionByIndex.set(p.index, p);

  const parts: string[] = [];
  parts.push(renderStyle(`.ds-staff-line { stroke: var(--_ds-fg-soft); stroke-width: 1; }`));
  parts.push(`<rect class="ds-bg" x="0" y="0" width="${width}" height="${height}" fill="var(--_ds-bg)"/>`);
  const watermark = renderWatermark(options.watermark, width, height);
  if (watermark) parts.push(watermark);
  if (header.svg) parts.push(header.svg);

  // Selection bands per system: one continuous band per run of consecutive selected notes.
  const selection = options.selection;
  const selectedSet = selection && selection.trackIndex === 0 ? new Set(selectionIndices(selection)) : null;
  if (selection && selectedSet) {
    const bySystem = new Map<number, PositionedStaffNote[]>();
    for (const p of positioned) {
      if (!selectedSet.has(p.index)) continue;
      const list = bySystem.get(p.systemIndex);
      if (list) list.push(p);
      else bySystem.set(p.systemIndex, [p]);
    }
    const bandParts: string[] = [];
    const pushBand = (systemIndex: number, left: number, right: number): void => {
      const row = rows[systemIndex];
      if (!row) return;
      const x1 = Math.max(padding - 2, left - 4);
      const x2 = Math.min(width - padding + 2, right + 4);
      bandParts.push(
        `<rect class="ds-selection-band" x="${x1.toFixed(1)}" y="${(row.top + 5).toFixed(
          1,
        )}" width="${Math.max(1, x2 - x1).toFixed(1)}" height="${(row.height - 10).toFixed(1)}" rx="2"/>`,
      );
    };
    for (const [systemIndex, list] of bySystem) {
      list.sort((a, b) => a.index - b.index);
      let runLeft = list[0].x - list[0].cellWidth / 2;
      let runRight = list[0].x + list[0].cellWidth / 2;
      let previousIndex = list[0].index;
      for (let i = 1; i < list.length; i++) {
        const note = list[i];
        const left = note.x - note.cellWidth / 2;
        const right = note.x + note.cellWidth / 2;
        if (note.index === previousIndex + 1) {
          runLeft = Math.min(runLeft, left);
          runRight = Math.max(runRight, right);
        } else {
          pushBand(systemIndex, runLeft, runRight);
          runLeft = left;
          runRight = right;
        }
        previousIndex = note.index;
      }
      pushBand(systemIndex, runLeft, runRight);
    }
    if (bandParts.length > 0) parts.push(`<g class="ds-selection-bands">${bandParts.join('')}</g>`);
  }

  // Staff lines, clef, key signature, time signature, barlines.
  const structureParts: string[] = [];
  for (const row of rows) {
    const { staffTop, staffBottom, contentStartX, rightX } = row;
    for (let i = 0; i < 5; i++) {
      const y = staffTop + i * STAFF_SPACING;
      structureParts.push(
        `<line class="ds-staff-line" x1="${padding}" y1="${y}" x2="${rightX.toFixed(1)}" y2="${y}"/>`,
      );
    }
    structureParts.push(
      `<text class="ds-clef" x="${padding + 4}" y="${(staffTop + 34).toFixed(1)}" font-size="44" font-family="${MUSIC_FONT_STACK}" fill="var(--_ds-fg)" aria-hidden="true">𝄞</text>`,
    );
    const ksCount = keySignatureCount(key);
    const flat = isFlatKey(key);
    const symbol = flat ? '♭' : '♯';
    for (let i = 0; i < ksCount; i++) {
      const symY = staffTop + (flat ? FLAT_POSITIONS[i] : SHARP_POSITIONS[i]);
      const symX = padding + CLEF_WIDTH + 4 + i * 7;
      structureParts.push(
        `<text class="ds-key-sig" x="${symX}" y="${(symY + 4).toFixed(1)}" font-size="13" font-family="${MUSIC_FONT_STACK}" fill="var(--_ds-fg-soft)">${symbol}</text>`,
      );
    }
    const tsX = padding + CLEF_WIDTH + ksWidth + 13;
    structureParts.push(
      `<text class="ds-time-top" x="${tsX}" y="${staffTop + 15}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--_ds-fg)">${score.timeSignature[0]}</text>`,
    );
    structureParts.push(
      `<text class="ds-time-bottom" x="${tsX}" y="${staffTop + 30}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--_ds-fg)">${score.timeSignature[1]}</text>`,
    );

    for (const measureLayout of row.measures) {
      const x = measureLayout.x + measureLayout.width;
      const isFinal =
        row.systemIndex === rows.length - 1 && measureLayout.measure.index === measures[measures.length - 1]?.index;
      if (isFinal) {
        structureParts.push(
          `<line x1="${(x - 5.5).toFixed(1)}" y1="${staffTop}" x2="${(x - 5.5).toFixed(1)}" y2="${staffBottom}" stroke="var(--_ds-fg)" stroke-width="1.2"/>`,
        );
        structureParts.push(
          `<line x1="${(x - 1.8).toFixed(1)}" y1="${staffTop}" x2="${(x - 1.8).toFixed(1)}" y2="${staffBottom}" stroke="var(--_ds-fg)" stroke-width="3.2"/>`,
        );
      } else {
        structureParts.push(
          `<line x1="${x.toFixed(1)}" y1="${staffTop}" x2="${x.toFixed(1)}" y2="${staffBottom}" stroke="var(--_ds-subtle)" stroke-width="1.1"/>`,
        );
      }
    }
    void contentStartX;
  }
  parts.push(`<g class="ds-staff-structure">${structureParts.join('\n')}</g>`);

  // Beams for groups of short notes. Individually flagged notes are handled below.
  const stemParts: string[] = [];
  const beamedIndices = new Set<number>();
  for (const row of rows) {
    for (const measureLayout of row.measures) {
      const items = measureLayout.measure.notes
        .map((mn) => ({ mn, pos: positionByIndex.get(mn.index)! }))
        .filter((item) => item.pos)
        .map(({ mn, pos }) => ({ pos, offset: mn.offset }));
      const beamGroup = beamGroupSize(score.timeSignature);
      let run: typeof items = [];
      let runGroup = -1;

      const flushRun = () => {
        if (run.length >= 2) {
          for (const item of run) beamedIndices.add(item.pos.index);
          const first = run[0].pos;
          const levelMax = Math.max(...run.map((r) => r.pos.display.underlines));
          for (let level = 1; level <= levelMax; level++) {
            const matching = run.filter((r) => r.pos.display.underlines >= level);
            if (matching.length === 0) continue;
            const shift = (level - 1) * 5 * (first.stemUp ? 1 : -1);
            const yOf = (p: PositionedStaffNote) => p.stemY + shift;
            if (matching.length === 1) {
              const p = matching[0].pos;
              const dir = p === run[0].pos ? 1 : -1;
              stemParts.push(
                `<line x1="${p.stemX.toFixed(1)}" y1="${yOf(p).toFixed(1)}" x2="${(p.stemX + dir * 9).toFixed(1)}" y2="${yOf(
                  p,
                ).toFixed(1)}" stroke="var(--_ds-fg)" stroke-width="4.2" stroke-linecap="butt"/>`,
              );
            } else {
              const a = matching[0].pos;
              const b = matching[matching.length - 1].pos;
              stemParts.push(
                `<line x1="${a.stemX.toFixed(1)}" y1="${yOf(a).toFixed(1)}" x2="${b.stemX.toFixed(1)}" y2="${yOf(
                  b,
                ).toFixed(1)}" stroke="var(--_ds-fg)" stroke-width="4.2" stroke-linecap="butt"/>`,
              );
            }
          }
        }
        run = [];
        runGroup = -1;
      };

      for (const item of items) {
        const p = item.pos;
        const isShort = !p.isRest && !p.noStem && p.display.underlines > 0;
        if (!isShort) {
          flushRun();
          continue;
        }
        const group = Math.floor((item.offset + 1e-6) / beamGroup);
        if (run.length > 0) {
          const prev = run[run.length - 1];
          const contiguous = Math.abs(prev.offset + prev.pos.note.duration - item.offset) < 1e-4;
          const sameDir = prev.pos.stemUp === p.stemUp;
          if (group !== runGroup || !contiguous || !sameDir) flushRun();
        }
        if (run.length === 0) runGroup = group;
        run.push(item);
      }
      flushRun();
    }
  }
  parts.push(`<g class="ds-stems">${stemParts.join('')}</g>`);

  // Note groups.
  const noteParts: string[] = [];
  for (const p of positioned) {
    const classes = ['ds-note-group'];
    if (selectedSet?.has(p.index)) classes.push('is-selected');
    if (options.activeNote === p.index) classes.push('is-active');
    if (options.playingIndex === p.index) classes.push('is-playing');

    const halves: string[] = [];
    halves.push(
      `<rect class="ds-note-bg" x="${(p.x - 11).toFixed(1)}" y="${(p.y - 12).toFixed(1)}" width="22" height="24" rx="5"/>`,
    );

    if (p.grace) {
      const g = p.grace;
      const graceParts: string[] = [];
      for (let ly = p.staffTop - STAFF_SPACING; ly >= g.y - 0.1; ly -= STAFF_SPACING) {
        graceParts.push(
          `<line x1="${(g.x - 5.5).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(g.x + 5.5).toFixed(
            1,
          )}" y2="${ly.toFixed(1)}" stroke="var(--_ds-fg-soft)" stroke-width="0.9"/>`,
        );
      }
      for (let ly = p.staffBottom + STAFF_SPACING; ly <= g.y + 0.1; ly += STAFF_SPACING) {
        graceParts.push(
          `<line x1="${(g.x - 5.5).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(g.x + 5.5).toFixed(
            1,
          )}" y2="${ly.toFixed(1)}" stroke="var(--_ds-fg-soft)" stroke-width="0.9"/>`,
        );
      }
      if (g.accidental) {
        graceParts.push(
          `<text class="ds-grace-accidental" x="${(g.x - 6.5).toFixed(1)}" y="${(g.y + 3).toFixed(
            1,
          )}" text-anchor="middle" font-size="9.5" font-family="${MUSIC_FONT_STACK}" fill="var(--_ds-accent)">${g.accidental}</text>`,
        );
      }
      graceParts.push(
        `<ellipse class="ds-grace-notehead" cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(
          1,
        )}" rx="3.8" ry="2.6" transform="rotate(-20 ${g.x.toFixed(1)} ${g.y.toFixed(
          1,
        )})" fill="var(--_ds-fg)" stroke="var(--_ds-fg)" stroke-width="0.7"/>`,
      );
      const up = g.stepIndex >= 34;
      const gsx = g.x + (up ? 3.1 : -3.1);
      const gsy = g.y + (up ? -18 : 18);
      graceParts.push(
        `<line class="ds-grace-stem" x1="${gsx.toFixed(1)}" y1="${g.y.toFixed(
          1,
        )}" x2="${gsx.toFixed(1)}" y2="${gsy.toFixed(1)}" stroke="var(--_ds-fg)" stroke-width="1.1"/>`,
      );
      // Slashed grace note (acciaccatura).
      const slashY = g.y + (up ? -11 : 11);
      graceParts.push(
        `<line class="ds-grace-slash" x1="${(gsx - 2.8).toFixed(1)}" y1="${(slashY + (up ? 4 : -4)).toFixed(
          1,
        )}" x2="${(gsx + 2.8).toFixed(1)}" y2="${(slashY - (up ? 4 : -4)).toFixed(
          1,
        )}" stroke="var(--_ds-fg)" stroke-width="1.3" stroke-linecap="round"/>`,
      );
      halves.push(`<g class="ds-grace" pointer-events="none">${graceParts.join('')}</g>`);
    }

    if (p.isRest) {
      const display = p.display;
      if (display.base >= 4) {
        halves.push(
          `<rect x="${(p.x - 6).toFixed(1)}" y="${(p.staffTop + 8).toFixed(1)}" width="12" height="4" fill="var(--_ds-fg)"/>`,
        );
      } else if (display.base >= 2) {
        halves.push(
          `<rect x="${(p.x - 6).toFixed(1)}" y="${(p.staffTop + 12).toFixed(1)}" width="12" height="4" fill="var(--_ds-fg)"/>`,
        );
      } else {
        const top = p.staffTop + 8;
        halves.push(
          `<path d="M ${(p.x + 3).toFixed(1)} ${top} L ${(p.x - 3.5).toFixed(1)} ${(top + 8).toFixed(1)} L ${(
            p.x + 3.5
          ).toFixed(1)} ${(top + 12).toFixed(1)} L ${(p.x - 3).toFixed(1)} ${(top + 22).toFixed(
            1,
          )}" fill="none" stroke="var(--_ds-fg)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
        );
        if (display.base <= 0.5) {
          halves.push(
            `<circle cx="${(p.x + 4.5).toFixed(1)}" cy="${(top + 4).toFixed(1)}" r="2.2" fill="var(--_ds-fg)"/>`,
          );
        }
      }
      if (display.dotted) {
        halves.push(
          `<circle cx="${(p.x + 11).toFixed(1)}" cy="${(p.staffTop + 16).toFixed(1)}" r="2" fill="var(--_ds-fg)"/>`,
        );
      }
    } else {
      // Ledger lines.
      for (let ly = p.staffTop - STAFF_SPACING; ly >= p.y - 0.1; ly -= STAFF_SPACING) {
        halves.push(
          `<line x1="${(p.x - 9).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(p.x + 9).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="var(--_ds-fg-soft)" stroke-width="1.1"/>`,
        );
      }
      for (let ly = p.staffBottom + STAFF_SPACING; ly <= p.y + 0.1; ly += STAFF_SPACING) {
        halves.push(
          `<line x1="${(p.x - 9).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(p.x + 9).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="var(--_ds-fg-soft)" stroke-width="1.1"/>`,
        );
      }

      if (p.accidental) {
        halves.push(
          `<text class="ds-accidental" x="${(p.x - 11).toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="14" font-family="${MUSIC_FONT_STACK}" fill="var(--_ds-accent)">${p.accidental === 'n' ? '♮' : p.accidental}</text>`,
        );
      }

      // Note head.
      if (p.openHead) {
        halves.push(
          `<ellipse class="ds-notehead" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" rx="5.9" ry="4.1" transform="rotate(-20 ${p.x.toFixed(
            1,
          )} ${p.y.toFixed(1)})" fill="var(--_ds-bg)" stroke="var(--_ds-fg)" stroke-width="1.7"/>`,
        );
      } else {
        halves.push(
          `<ellipse class="ds-notehead" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" rx="5.6" ry="3.9" transform="rotate(-20 ${p.x.toFixed(
            1,
          )} ${p.y.toFixed(1)})" fill="var(--_ds-fg)" stroke="var(--_ds-fg)" stroke-width="1"/>`,
        );
      }

      // Stem.
      if (!p.noStem) {
        halves.push(
          `<line x1="${p.stemX.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${p.stemX.toFixed(1)}" y2="${p.stemY.toFixed(
            1,
          )}" stroke="var(--_ds-fg)" stroke-width="1.5"/>`,
        );
        if (!beamedIndices.has(p.index) && p.display.underlines > 0) {
          const dir = p.stemUp ? 1 : -1;
          for (let level = 0; level < Math.min(p.display.underlines, 3); level++) {
            const fy = p.stemY + dir * level * 5;
            halves.push(
              `<path d="M ${p.stemX.toFixed(1)} ${fy.toFixed(1)} Q ${(p.stemX + 8).toFixed(1)} ${(fy + dir * 3).toFixed(
                1,
              )} ${(p.stemX + 5).toFixed(1)} ${(fy + dir * 10).toFixed(1)}" fill="none" stroke="var(--_ds-fg)" stroke-width="1.7" stroke-linecap="round"/>`,
            );
          }
        }
      }

      if (p.display.dotted) {
        halves.push(`<circle cx="${(p.x + 11.5).toFixed(1)}" cy="${p.y.toFixed(1)}" r="2" fill="var(--_ds-fg)"/>`);
      }
    }

    if (showLyrics && p.note.lyric) {
      halves.push(
        `<text class="ds-lyric" x="${p.x.toFixed(1)}" y="${p.lyricY.toFixed(1)}" text-anchor="middle" font-size="12.5" fill="var(--_ds-muted)">${escapeXml(
          p.note.lyric,
        )}</text>`,
      );
    }

    const row = rows[p.systemIndex];
    const hitHeight = row.hasLyrics ? 96 : 70;
    halves.push(
      `<rect class="ds-note-hit" x="${(p.x - p.cellWidth / 2).toFixed(1)}" y="${(row.top + 4).toFixed(1)}" width="${p.cellWidth.toFixed(
        1,
      )}" height="${hitHeight}" data-hit-index="${p.index}"/>`,
    );

    noteParts.push(
      `<g class="${classes.join(' ')}" data-note-index="${p.index}" data-measure-index="${p.measureIndex}" data-beat="${p.startBeat.toFixed(4)}">${halves.join(
        '',
      )}</g>`,
    );
  }
  parts.push(`<g class="ds-notes">${noteParts.join('\n')}</g>`);

  // Ties.
  const tieParts: string[] = [];
  for (const p of positioned) {
    if (!p.note.tie || p.isRest) continue;
    const next = positionByIndex.get(p.index + 1);
    if (!next || next.isRest) continue;
    const below = p.stemUp;
    if (p.systemIndex === next.systemIndex) {
      const y = below ? Math.max(p.y, next.y) + 10 : Math.min(p.y, next.y) - 12;
      const controlY = below ? y + 7 : y - 7;
      const midX = (p.x + next.x) / 2;
      tieParts.push(
        `<path d="M ${(p.x + 3).toFixed(1)} ${y.toFixed(1)} Q ${midX.toFixed(1)} ${controlY.toFixed(1)} ${(
          next.x - 3
        ).toFixed(
          1,
        )} ${y.toFixed(1)}" fill="none" stroke="var(--_ds-fg-soft)" stroke-width="1.4" stroke-linecap="round"/>`,
      );
    } else {
      const row = rows[p.systemIndex];
      tieParts.push(
        `<path d="M ${(p.x + 3).toFixed(1)} ${(p.y - 10).toFixed(1)} Q ${((p.x + row.rightX) / 2).toFixed(1)} ${(
          p.y - 17
        ).toFixed(
          1,
        )} ${row.rightX.toFixed(1)} ${(p.y - 6).toFixed(1)}" fill="none" stroke="var(--_ds-fg-soft)" stroke-width="1.4" stroke-linecap="round"/>`,
      );
    }
  }
  if (tieParts.length > 0) parts.push(`<g class="ds-ties" pointer-events="none">${tieParts.join('')}</g>`);

  // Cursor caret.
  if (options.cursor !== null && options.cursor !== undefined) {
    const caret = caretPosition(options.cursor, positioned, rows, padding);
    if (caret) {
      parts.push(
        `<g class="ds-cursor" pointer-events="none"><line x1="${caret.x.toFixed(1)}" y1="${(caret.staffTop - 6).toFixed(
          1,
        )}" x2="${caret.x.toFixed(1)}" y2="${(caret.staffTop + 38).toFixed(1)}" stroke="var(--_ds-accent)" stroke-width="2.2" stroke-linecap="round"/></g>`,
      );
    }
  }

  const extensionSvg = renderExtensionLayers(options.extensions, {
    score,
    view: 'staff',
    width,
    height,
    notes: noteBoxes,
    measures: measureBoxes,
    options,
  });
  if (extensionSvg) parts.push(extensionSvg);

  const label = score.title ? `Score: ${score.title}` : 'Staff score';
  const rootClass = [options.className, 'ds-view-staff'].filter(Boolean).join(' ');
  const svg = `${svgOpenTag(width, height, rootClass, label)}
${parts.join('\n')}
</svg>`;
  const result: RenderedScore = { svg, width, height, view: 'staff' };
  return { result, notes: noteBoxes, measures: measureBoxes };
}

function caretPosition(
  cursor: number,
  positioned: PositionedStaffNote[],
  rows: StaffRow[],
  padding: number,
): { x: number; staffTop: number } | null {
  if (rows.length === 0) return null;
  if (positioned.length === 0) {
    return { x: padding + CLEF_WIDTH + 60, staffTop: rows[0].staffTop };
  }
  if (cursor <= 0) {
    return { x: positioned[0].x - 14, staffTop: positioned[0].staffTop };
  }
  if (cursor >= positioned.length) {
    const last = positioned[positioned.length - 1];
    return { x: last.x + 16, staffTop: last.staffTop };
  }
  const prev = positioned[cursor - 1];
  const next = positioned[cursor];
  if (prev.systemIndex === next.systemIndex) {
    return { x: (prev.x + next.x) / 2, staffTop: prev.staffTop };
  }
  return { x: prev.x + 16, staffTop: prev.staffTop };
}

export function renderStaff(score: Score, options: RenderOptions = {}): RenderedScore {
  return layoutStaff(score, options).result;
}
