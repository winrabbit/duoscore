import {
  REST,
  degreeFromPitch,
  getDurationDisplay,
  getExtensionDashes,
  measureCapacity,
  selectionIndices,
  splitMeasures,
  type Measure,
  type MeasureNote,
  type NoteAccidental,
  type Score,
} from '@duoscore/core';
import type { MeasureBox, NoteBox, RenderLayout, RenderOptions, RenderedScore } from './types';
import {
  DEFAULT_PADDING,
  DEFAULT_WIDTH,
  escapeXml,
  estimateTextWidth,
  renderExtensionLayers,
  renderHeader,
  renderStyle,
  renderWatermark,
  svgOpenTag,
} from './svg';

interface JianpuSlot {
  kind: 'digit' | 'dash';
  noteIndex: number;
  intrinsicWidth: number;
}

interface JianpuCell {
  measureNote: MeasureNote;
  dashCount: number;
  hasAugmentationDot: boolean;
  accidental: NoteAccidental;
  isRest: boolean;
  mainWidth: number;
  graceWidth: number;
  digitWidth: number;
  slots: JianpuSlot[];
  totalWidth: number;
}

interface JianpuMeasureLayout {
  measure: Measure;
  intrinsicWidth: number;
  width: number;
  x: number;
  cells: JianpuCell[];
}

interface JianpuRow {
  measures: JianpuMeasureLayout[];
  hasLyrics: boolean;
  top: number;
  height: number;
  baseline: number;
}

interface PositionedJianpuNote {
  index: number;
  note: MeasureNote['note'];
  /** Center of the digit (and lyric) column. */
  x: number;
  /** Center of the optional grace note (倚音) before the digit. */
  graceX: number;
  /** Centers of trailing extension dashes (增时线). */
  dashXs: number[];
  dashCount: number;
  hasAugmentationDot: boolean;
  /** Full horizontal span of the note: digit slot + dash slots. */
  slotStartX: number;
  slotEndX: number;
  cellWidth: number;
  baseline: number;
  lyricY: number;
  systemIndex: number;
  measureIndex: number;
  startBeat: number;
  display: ReturnType<typeof getDurationDisplay>;
  degree: number | null;
  accidental: NoteAccidental;
  octave: number;
  isRest: boolean;
}

const ROW_HEIGHT_NO_LYRICS = 84;
const ROW_HEIGHT_LYRICS = 104;
const BASELINE_OFFSET = 44;
const LYRIC_OFFSET = 50;
const H_PADDING = 14;
const DIGIT_FONT_SIZE = 24;
const LYRIC_FONT_SIZE = 13;
const DASH_SLOT_WIDTH = 28;
const MAX_OCTAVE_DOTS = 3;

function beamGroupSize(timeSignature: [number, number]): number {
  const [num, den] = timeSignature;
  if (den === 8 && num % 3 === 0) return (4 / den) * 3; // compound meter: dotted quarter
  return 4 / den;
}

function buildCell(measureNote: MeasureNote, key: number, showLyrics: boolean): JianpuCell {
  const note = measureNote.note;
  const display = getDurationDisplay(note.duration);
  const dashCount = getExtensionDashes(note.duration);
  const hasAugmentationDot = dashCount === 0 && display.dotted;
  const isRest = note.pitch === REST;
  const info = isRest ? null : (note.spelling ?? degreeFromPitch(note.pitch, key));
  const accidental: NoteAccidental = info?.accidental ?? '';
  const lyricWidth = showLyrics && note.lyric ? estimateTextWidth(note.lyric, LYRIC_FONT_SIZE) + 12 : 0;
  const accidentalWidth = accidental ? (accidental.length > 1 || accidental === 'n' ? 10 : 5) : 0;
  const baseWidth = 30 + accidentalWidth + (hasAugmentationDot ? 4 : 0);
  const mainWidth = Math.max(baseWidth, lyricWidth);
  const graceWidth = !isRest && note.grace ? 16 : 0;
  const digitWidth = mainWidth + graceWidth;
  const slots: JianpuSlot[] = [{ kind: 'digit', noteIndex: measureNote.index, intrinsicWidth: digitWidth }];
  for (let i = 0; i < dashCount; i++) {
    slots.push({ kind: 'dash', noteIndex: measureNote.index, intrinsicWidth: DASH_SLOT_WIDTH });
  }
  const totalWidth = slots.reduce((sum, slot) => sum + slot.intrinsicWidth, 0);
  return {
    measureNote,
    dashCount,
    hasAugmentationDot,
    accidental,
    isRest,
    mainWidth,
    graceWidth,
    digitWidth,
    slots,
    totalWidth,
  };
}

function packRows(
  measures: Measure[],
  score: Score,
  availableWidth: number,
  showLyrics: boolean,
): JianpuMeasureLayout[][] {
  const measureLayouts: JianpuMeasureLayout[] = measures.map((measure) => {
    const cells = measure.notes.map((measureNote) => buildCell(measureNote, score.key, showLyrics));
    const inner = cells.reduce((sum, cell) => sum + cell.totalWidth, 0);
    return {
      measure,
      intrinsicWidth: Math.max(74, inner + H_PADDING * 2),
      width: 0,
      x: 0,
      cells,
    };
  });

  if (measureLayouts.length === 0) {
    const empty: Measure = {
      index: 0,
      capacity: measureCapacity(score.timeSignature),
      notes: [],
      startBeat: 0,
      endBeat: measureCapacity(score.timeSignature),
    };
    measureLayouts.push({
      measure: empty,
      intrinsicWidth: Math.max(74, Math.min(200, availableWidth)),
      width: 0,
      x: 0,
      cells: [],
    });
  }

  const rows: JianpuMeasureLayout[][] = [];
  let current: JianpuMeasureLayout[] = [];
  let currentWidth = 0;
  for (const layout of measureLayouts) {
    if (current.length > 0 && currentWidth + layout.intrinsicWidth > availableWidth) {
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

export function layoutJianpu(score: Score, options: RenderOptions = {}): RenderLayout {
  const width = Math.max(320, Math.round(options.width ?? DEFAULT_WIDTH));
  const padding = options.padding ?? DEFAULT_PADDING;
  const showLyrics = options.showLyrics !== false;
  const availableWidth = Math.max(160, width - padding * 2);
  const notes = score.tracks[0]?.notes ?? [];
  const measures = splitMeasures(notes, measureCapacity(score.timeSignature));
  const rawRows = packRows(measures, score, availableWidth, showLyrics);
  const header = renderHeader(score, width, padding, options, 'jianpu');

  const rows: JianpuRow[] = [];
  const hasExtensions = (options.extensions?.length ?? 0) > 0;
  const extensionTop = hasExtensions ? 26 : 0;
  const extensionBottom = hasExtensions ? 26 : 0;
  let cursorTop = header.height + 2;
  const totalRows = rawRows.length;

  rawRows.forEach((rowMeasures, rowIndex) => {
    const intrinsicSum = rowMeasures.reduce((sum, m) => sum + m.intrinsicWidth, 0);
    const isLast = rowIndex === totalRows - 1;
    let scale = availableWidth / Math.max(1, intrinsicSum);
    if (intrinsicSum > availableWidth) {
      scale = availableWidth / intrinsicSum;
    } else if (isLast && rowMeasures.length === 1 && scale > 1.45) {
      // Don't stretch a short final measure across the whole line.
      scale = 1.45;
    }
    let x = padding;
    for (const measureLayout of rowMeasures) {
      measureLayout.width = measureLayout.intrinsicWidth * scale;
      measureLayout.x = x;
      x += measureLayout.width;
    }
    const hasLyrics = showLyrics && rowMeasures.some((m) => m.measure.notes.some((n) => !!n.note.lyric));
    const height = (hasLyrics ? ROW_HEIGHT_LYRICS : ROW_HEIGHT_NO_LYRICS) + extensionTop + extensionBottom;
    rows.push({
      measures: rowMeasures,
      hasLyrics,
      top: cursorTop,
      height,
      baseline: cursorTop + extensionTop + BASELINE_OFFSET,
    });
    cursorTop += height;
  });

  const height = Math.max(160, Math.round(cursorTop + 16));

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

  const positioned: PositionedJianpuNote[] = [];
  const noteBoxes: NoteBox[] = [];

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    for (const measureLayout of row.measures) {
      const { measure, cells, width: mWidth, x: mX } = measureLayout;
      const allSlots = cells.flatMap((cell) => cell.slots);
      const slotIntrinsicSum = Math.max(
        1,
        allSlots.reduce((sum, slot) => sum + slot.intrinsicWidth, 0),
      );
      const innerWidth = Math.max(1, mWidth - H_PADDING * 2);
      const scale = innerWidth / slotIntrinsicSum;
      let cursorX = mX + H_PADDING;

      for (const cell of cells) {
        const { note, index, startBeat } = cell.measureNote;
        const display = getDurationDisplay(note.duration);
        const info = cell.isRest ? null : (note.spelling ?? degreeFromPitch(note.pitch, score.key));
        let digitX = cursorX;
        let graceX = cursorX;
        const dashXs: number[] = [];
        let slotStartX = cursorX;
        let slotEndX = cursorX;
        let first = true;

        for (const slot of cell.slots) {
          const scaledWidth = slot.intrinsicWidth * scale;
          const left = cursorX;
          const center = left + scaledWidth / 2;
          const right = cursorX + scaledWidth;
          if (first) {
            slotStartX = left;
            first = false;
          }
          slotEndX = right;
          cursorX = right;
          if (slot.kind === 'digit') {
            if (cell.graceWidth > 0) {
              const graceSpan = cell.graceWidth * scale;
              const mainSpan = cell.mainWidth * scale;
              graceX = left + graceSpan / 2;
              digitX = left + graceSpan + mainSpan / 2;
            } else {
              digitX = center;
              graceX = center;
            }
          } else dashXs.push(center);
        }

        positioned.push({
          index,
          note,
          x: digitX,
          graceX,
          dashXs,
          dashCount: cell.dashCount,
          hasAugmentationDot: cell.hasAugmentationDot,
          slotStartX,
          slotEndX,
          cellWidth: Math.max(18, slotEndX - slotStartX),
          baseline: row.baseline,
          lyricY: row.baseline + LYRIC_OFFSET,
          systemIndex: rowIndex,
          measureIndex: measure.index,
          startBeat,
          display,
          degree: info?.degree ?? null,
          accidental: info?.accidental ?? '',
          octave: info?.octave ?? 0,
          isRest: cell.isRest,
        });
        noteBoxes.push({
          index,
          x: digitX,
          y: row.baseline,
          measureIndex: measure.index,
          systemIndex: rowIndex,
        });
      }
    }
  }

  const positionByIndex = new Map<number, PositionedJianpuNote>();
  for (const p of positioned) positionByIndex.set(p.index, p);

  const parts: string[] = [];
  parts.push(renderStyle());
  parts.push(`<rect class="ds-bg" x="0" y="0" width="${width}" height="${height}" fill="var(--_ds-bg)"/>`);
  const watermark = renderWatermark(options.watermark, width, height);
  if (watermark) parts.push(watermark);
  if (header.svg) parts.push(header.svg);

  // Selection bands per system: one continuous band per run of consecutive selected notes.
  const selection = options.selection;
  const selectedSet = selection && selection.trackIndex === 0 ? new Set(selectionIndices(selection)) : null;
  if (selection && selectedSet) {
    const bySystem = new Map<number, PositionedJianpuNote[]>();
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
      const x1 = Math.max(padding - 2, left - 8);
      const x2 = Math.min(width - padding + 2, right + 8);
      bandParts.push(
        `<rect class="ds-selection-band" x="${x1.toFixed(1)}" y="${(row.top + 5).toFixed(
          1,
        )}" width="${Math.max(1, x2 - x1).toFixed(1)}" height="${(row.height - 10).toFixed(1)}" rx="2"/>`,
      );
    };
    for (const [systemIndex, list] of bySystem) {
      list.sort((a, b) => a.index - b.index);
      let runStartX = list[0].slotStartX;
      let runEndX = list[0].slotEndX;
      let previousIndex = list[0].index;
      for (let i = 1; i < list.length; i++) {
        const note = list[i];
        if (note.index === previousIndex + 1) {
          runEndX = Math.max(runEndX, note.slotEndX);
        } else {
          pushBand(systemIndex, runStartX, runEndX);
          runStartX = note.slotStartX;
          runEndX = note.slotEndX;
        }
        previousIndex = note.index;
      }
      pushBand(systemIndex, runStartX, runEndX);
    }
    if (bandParts.length > 0) parts.push(`<g class="ds-selection-bands">${bandParts.join('')}</g>`);
  }

  // Bar lines per measure.
  const barParts: string[] = [];
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    for (const measureLayout of row.measures) {
      const x = measureLayout.x + measureLayout.width;
      const isFinal =
        measureLayout.measure.index === measures[measures.length - 1]?.index && measureLayout.measure.notes.length >= 0;
      const y1 = row.baseline - 22;
      const y2 = row.baseline + 18;
      if (isFinal && rowIndex === rows.length - 1) {
        barParts.push(
          `<line x1="${x - 5.5}" y1="${y1}" x2="${x - 5.5}" y2="${y2}" stroke="var(--_ds-fg)" stroke-width="1.4" stroke-linecap="round"/>`,
        );
        barParts.push(
          `<line x1="${x - 1.5}" y1="${y1}" x2="${x - 1.5}" y2="${y2}" stroke="var(--_ds-fg)" stroke-width="3.4" stroke-linecap="round"/>`,
        );
      } else {
        barParts.push(
          `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="var(--_ds-fg-soft)" stroke-width="1.25" stroke-linecap="round"/>`,
        );
      }
    }
  }
  parts.push(`<g class="ds-barlines">${barParts.join('')}</g>`);

  // Underlines (减时线), grouped by beat.
  const beamGroup = beamGroupSize(score.timeSignature);
  const underlineParts: string[] = [];
  for (const row of rows) {
    for (const measureLayout of row.measures) {
      const measurePositions = measureLayout.measure.notes
        .map((mn) => ({ mn, pos: positionByIndex.get(mn.index)! }))
        .filter((item) => item.pos);
      interface RunItem {
        mn: MeasureNote;
        pos: PositionedJianpuNote;
      }
      let run: RunItem[] = [];
      let runGroup = -1;

      const flushRun = () => {
        if (run.length === 0) return;
        const maxLevel = Math.max(...run.map((item) => item.pos.display.underlines));
        for (let level = 1; level <= maxLevel; level++) {
          const y = run[0].pos.baseline + 6 + (level - 1) * 4.5;
          let segment: RunItem[] = [];
          const flushSegment = () => {
            if (segment.length === 0) return;
            const first = segment[0];
            const last = segment[segment.length - 1];
            const x1 = first.pos.x - 10;
            const x2 = last.pos.x + 10;
            underlineParts.push(
              `<line x1="${x1.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(
                1,
              )}" y2="${y.toFixed(1)}" stroke="var(--_ds-fg)" stroke-width="2" stroke-linecap="round"/>`,
            );
            segment = [];
          };
          for (const item of run) {
            if (item.pos.display.underlines >= level) {
              const prev = segment[segment.length - 1];
              if (prev && item.pos.x - prev.pos.x > 62) flushSegment();
              segment.push(item);
            } else {
              flushSegment();
            }
          }
          flushSegment();
        }
        run = [];
        runGroup = -1;
      };

      for (const item of measurePositions) {
        const { mn, pos } = item;
        if (!pos.display.short) {
          flushRun();
          continue;
        }
        const group = Math.floor((mn.offset + 1e-6) / beamGroup);
        if (run.length > 0) {
          const prev = run[run.length - 1];
          const contiguous = Math.abs(prev.mn.offset + prev.mn.note.duration - mn.offset) < 1e-4;
          if (group !== runGroup || !contiguous) flushRun();
        }
        if (run.length === 0) runGroup = group;
        run.push(item);
      }
      flushRun();
    }
  }
  parts.push(`<g class="ds-underlines">${underlineParts.join('')}</g>`);

  // Ties.
  const tieParts: string[] = [];
  for (const p of positioned) {
    if (!p.note.tie) continue;
    const next = positionByIndex.get(p.index + 1);
    if (!next) continue;
    const topA = p.baseline - 21 - Math.max(0, Math.min(p.octave, MAX_OCTAVE_DOTS)) * 7;
    const topB = next.baseline - 21 - Math.max(0, Math.min(next.octave, MAX_OCTAVE_DOTS)) * 7;
    if (p.systemIndex === next.systemIndex) {
      const y = Math.min(topA, topB) - 7;
      const midX = (p.x + next.x) / 2;
      tieParts.push(
        `<path d="M ${(p.x + 2).toFixed(1)} ${y.toFixed(1)} Q ${midX.toFixed(1)} ${(y - 10).toFixed(
          1,
        )} ${(next.x - 2).toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="var(--_ds-fg-soft)" stroke-width="1.6" stroke-linecap="round"/>`,
      );
    } else {
      const rightX = padding + availableWidth - 2;
      const leftX = padding + 2;
      const yA = topA - 7;
      const yB = topB - 7;
      tieParts.push(
        `<path d="M ${(p.x + 2).toFixed(1)} ${yA.toFixed(1)} Q ${((p.x + rightX) / 2).toFixed(
          1,
        )} ${(yA - 8).toFixed(1)} ${rightX.toFixed(1)} ${(yA + 2).toFixed(
          1,
        )}" fill="none" stroke="var(--_ds-fg-soft)" stroke-width="1.6" stroke-linecap="round"/>`,
      );
      tieParts.push(
        `<path d="M ${leftX.toFixed(1)} ${(yB + 2).toFixed(1)} Q ${((leftX + next.x) / 2).toFixed(
          1,
        )} ${(yB - 8).toFixed(1)} ${(next.x - 2).toFixed(1)} ${yB.toFixed(
          1,
        )}" fill="none" stroke="var(--_ds-fg-soft)" stroke-width="1.6" stroke-linecap="round"/>`,
      );
    }
  }
  if (tieParts.length > 0) parts.push(`<g class="ds-ties" pointer-events="none">${tieParts.join('')}</g>`);

  // Note groups.
  const noteParts: string[] = [];
  for (const p of positioned) {
    const classes = ['ds-note-group'];
    if (selectedSet?.has(p.index)) classes.push('is-selected');
    if (options.activeNote === p.index) classes.push('is-active');
    if (options.playingIndex === p.index) classes.push('is-playing');

    const digit = p.isRest ? '0' : String(p.degree ?? 1);
    const color = p.isRest ? 'var(--_ds-muted)' : 'var(--_ds-fg)';
    const halves: string[] = [];
    const span = p.slotEndX - p.slotStartX;

    halves.push(
      `<rect class="ds-note-bg" x="${(p.slotStartX - 1).toFixed(1)}" y="${(p.baseline - 29).toFixed(
        1,
      )}" width="${(span + 2).toFixed(1)}" height="50" rx="4"/>`,
    );

    const graceInfo = p.note.grace ? degreeFromPitch(p.note.grace.pitch, score.key) : null;
    if (p.note.grace && graceInfo) {
      const gx = p.graceX;
      const gy = p.baseline - 14;
      const graceParts: string[] = [];
      if (graceInfo.accidental) {
        graceParts.push(
          `<text class="ds-grace-accidental" x="${(gx - 8).toFixed(1)}" y="${(gy + 3).toFixed(
            1,
          )}" text-anchor="middle" font-size="9" font-weight="700" fill="var(--_ds-accent)">${escapeXml(
            graceInfo.accidental,
          )}</text>`,
        );
      }
      graceParts.push(
        `<text class="ds-grace-digit" x="${gx.toFixed(1)}" y="${gy.toFixed(
          1,
        )}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${color}">${escapeXml(
          String(graceInfo.degree),
        )}</text>`,
      );
      // Grace notes use sixteenth-style double underlines.
      for (let k = 0; k < 2; k++) {
        const uy = p.baseline - 10.5 + k * 3;
        graceParts.push(
          `<line class="ds-grace-underline" x1="${(gx - 5).toFixed(1)}" y1="${uy.toFixed(
            1,
          )}" x2="${(gx + 5).toFixed(1)}" y2="${uy.toFixed(1)}" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`,
        );
      }
      if (graceInfo.octave > 0) {
        graceParts.push(
          `<circle class="ds-grace-octave-dot" cx="${gx.toFixed(1)}" cy="${(gy - 11).toFixed(
            1,
          )}" r="1.5" fill="${color}"/>`,
        );
      } else if (graceInfo.octave < 0) {
        graceParts.push(
          `<circle class="ds-grace-octave-dot" cx="${gx.toFixed(1)}" cy="${(p.baseline + 6).toFixed(
            1,
          )}" r="1.5" fill="${color}"/>`,
        );
      }
      const hookEndX = Math.max(gx + 10, p.x - 9);
      graceParts.push(
        `<path class="ds-grace-hook" d="M ${(gx + 5).toFixed(1)} ${(p.baseline - 11.5).toFixed(
          1,
        )} Q ${(gx + 9).toFixed(1)} ${(p.baseline - 5).toFixed(1)} ${hookEndX.toFixed(
          1,
        )} ${(p.baseline - 2).toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>`,
      );
      halves.push(`<g class="ds-grace" pointer-events="none">${graceParts.join('')}</g>`);
    }

    if (p.accidental) {
      halves.push(
        `<text class="ds-accidental" x="${(p.x - 13).toFixed(1)}" y="${(p.baseline - 3).toFixed(
          1,
        )}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--_ds-accent)">${escapeXml(
          p.accidental === 'n' ? '♮' : p.accidental,
        )}</text>`,
      );
    }

    halves.push(
      `<text class="ds-digit" x="${p.x.toFixed(1)}" y="${p.baseline.toFixed(
        1,
      )}" text-anchor="middle" font-size="${DIGIT_FONT_SIZE}" font-weight="700" fill="${color}">${escapeXml(
        digit,
      )}</text>`,
    );

    // Extension dashes (增时线) for half notes and longer.
    for (const dashX of p.dashXs) {
      halves.push(
        `<line class="ds-dash" x1="${(dashX - 6).toFixed(1)}" y1="${(p.baseline - 9).toFixed(
          1,
        )}" x2="${(dashX + 6).toFixed(1)}" y2="${(p.baseline - 9).toFixed(
          1,
        )}" stroke="${color}" stroke-width="3.2" stroke-linecap="round"/>`,
      );
    }

    if (p.hasAugmentationDot) {
      halves.push(
        `<circle class="ds-dot" cx="${(p.x + 13).toFixed(1)}" cy="${(p.baseline - 6).toFixed(
          1,
        )}" r="2.4" fill="${color}"/>`,
      );
    }

    // Octave dots.
    if (p.octave > 0) {
      for (let k = 0; k < Math.min(p.octave, MAX_OCTAVE_DOTS); k++) {
        halves.push(
          `<circle class="ds-octave-dot" cx="${p.x.toFixed(1)}" cy="${(p.baseline - 27 - k * 7).toFixed(
            1,
          )}" r="2.3" fill="${color}"/>`,
        );
      }
    } else if (p.octave < 0) {
      for (let k = 0; k < Math.min(-p.octave, MAX_OCTAVE_DOTS); k++) {
        halves.push(
          `<circle class="ds-octave-dot" cx="${p.x.toFixed(1)}" cy="${(p.baseline + 22 + k * 7).toFixed(
            1,
          )}" r="2.3" fill="${color}"/>`,
        );
      }
    }

    if (showLyrics && p.note.lyric) {
      halves.push(
        `<text class="ds-lyric" x="${p.x.toFixed(1)}" y="${p.lyricY.toFixed(
          1,
        )}" text-anchor="middle" font-size="${LYRIC_FONT_SIZE}" fill="var(--_ds-muted)">${escapeXml(
          p.note.lyric,
        )}</text>`,
      );
    }

    const row = rows[p.systemIndex];
    const hitHeight = row.hasLyrics ? 88 : 66;
    halves.push(
      `<rect class="ds-note-hit" x="${p.slotStartX.toFixed(1)}" y="${(p.baseline - 30).toFixed(
        1,
      )}" width="${Math.max(18, span).toFixed(1)}" height="${hitHeight}" data-hit-index="${p.index}"/>`,
    );

    noteParts.push(
      `<g class="${classes.join(' ')}" data-note-index="${p.index}" data-measure-index="${
        p.measureIndex
      }" data-beat="${p.startBeat.toFixed(4)}" data-dashes="${p.dashCount}">${halves.join('')}</g>`,
    );
  }
  parts.push(`<g class="ds-notes">${noteParts.join('\n')}</g>`);

  // Insertion cursor caret.
  if (options.cursor !== null && options.cursor !== undefined) {
    const caret = caretPosition(options.cursor, positioned, rows, padding);
    if (caret) {
      parts.push(
        `<g class="ds-cursor" pointer-events="none"><line x1="${caret.x.toFixed(
          1,
        )}" y1="${(caret.baseline - 25).toFixed(1)}" x2="${caret.x.toFixed(
          1,
        )}" y2="${(caret.baseline + 13).toFixed(1)}" stroke="var(--_ds-accent)" stroke-width="2.4" stroke-linecap="round"/></g>`,
      );
    }
  }

  const extensionSvg = renderExtensionLayers(options.extensions, {
    score,
    view: 'jianpu',
    width,
    height,
    notes: noteBoxes,
    measures: measureBoxes,
    options,
  });
  if (extensionSvg) parts.push(extensionSvg);

  const label = score.title ? `Score: ${score.title}` : 'Jianpu score';
  const rootClass = [options.className, 'ds-view-jianpu'].filter(Boolean).join(' ');
  const svg = `${svgOpenTag(width, height, rootClass, label)}
${parts.join('\n')}
</svg>`;

  const result: RenderedScore = { svg, width, height, view: 'jianpu' };
  return { result, notes: noteBoxes, measures: measureBoxes };
}

function caretPosition(
  cursor: number,
  positioned: PositionedJianpuNote[],
  rows: JianpuRow[],
  padding: number,
): { x: number; baseline: number } | null {
  if (rows.length === 0) return null;
  if (positioned.length === 0) {
    return { x: padding + 20, baseline: rows[0].baseline };
  }
  if (cursor <= 0) {
    return { x: positioned[0].slotStartX - 4, baseline: positioned[0].baseline };
  }
  if (cursor >= positioned.length) {
    const last = positioned[positioned.length - 1];
    return { x: last.slotEndX + 4, baseline: last.baseline };
  }
  const prev = positioned[cursor - 1];
  const next = positioned[cursor];
  if (prev.systemIndex === next.systemIndex) {
    return { x: (prev.slotEndX + next.slotStartX) / 2, baseline: prev.baseline };
  }
  return { x: prev.slotEndX + 4, baseline: prev.baseline };
}

export function renderJianpu(score: Score, options: RenderOptions = {}): RenderedScore {
  return layoutJianpu(score, options).result;
}
