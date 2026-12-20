import {
  REST,
  createEmptyScore,
  createNote,
  createRest,
  getDurationDisplay,
  measureCapacity,
  normalizeKey,
  scoreFromJSON,
  scoreToJSON,
  splitMeasures,
  type Note,
  type Score,
} from '@duoscore/core';
import { exportMIDI, importMIDI } from './midi';
import { exportPDF, exportPDFBlob } from './pdf';
import { exportPNG, exportPNGBlob, exportSVG, exportSVGBlob } from './image';

const DIVISIONS = 16; // ticks per quarter note (supports 32nd notes exactly)

const FIFTHS_BY_KEY: Record<number, number> = {
  0: 0,
  7: 1,
  2: 2,
  9: 3,
  4: 4,
  11: 5,
  6: 6,
  1: 7,
  5: -1,
  10: -2,
  3: -3,
  8: -4,
};

const KEY_BY_FIFTHS: Record<number, number> = {
  0: 0,
  1: 7,
  2: 2,
  3: 9,
  4: 4,
  5: 11,
  6: 6,
  7: 1,
  '-1': 5,
  '-2': 10,
  '-3': 3,
  '-4': 8,
};

const SHARP_SPELLING: Array<[string, number]> = [
  ['C', 0],
  ['C', 1],
  ['D', 0],
  ['D', 1],
  ['E', 0],
  ['F', 0],
  ['F', 1],
  ['G', 0],
  ['G', 1],
  ['A', 0],
  ['A', 1],
  ['B', 0],
];

const FLAT_SPELLING: Array<[string, number]> = [
  ['C', 0],
  ['D', -1],
  ['D', 0],
  ['E', -1],
  ['E', 0],
  ['F', 0],
  ['G', -1],
  ['G', 0],
  ['A', -1],
  ['A', 0],
  ['B', -1],
  ['B', 0],
];

const DURATION_TYPE: Record<string, string> = {
  '4': 'whole',
  '2': 'half',
  '1': 'quarter',
  '0.5': 'eighth',
  '0.25': '16th',
  '0.125': '32nd',
  '0.0625': '64th',
};

const STEP_TO_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function xmlEscape(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isFlatKey(key: number): boolean {
  const k = normalizeKey(key);
  return k === 5 || k === 10 || k === 3 || k === 8;
}

function spellingForPitch(pitch: number, key: number): { step: string; alter: number; octave: number } {
  const pc = ((pitch % 12) + 12) % 12;
  const octave = Math.floor(pitch / 12) - 1;
  const [step, alter] = (isFlatKey(key) ? FLAT_SPELLING : SHARP_SPELLING)[pc];
  return { step, alter, octave };
}

function durationTypeFor(base: number): string {
  return DURATION_TYPE[String(base)] ?? 'quarter';
}

function noteToXml(note: Note, key: number, previousPitch: number | null, prevTie: boolean): string {
  const parts: string[] = ['<note>'];
  const display = getDurationDisplay(note.duration);
  const ticks = Math.max(1, Math.round(note.duration * DIVISIONS));
  if (note.pitch === REST) {
    parts.push('<rest/>');
  } else {
    const spelling = spellingForPitch(note.pitch, key);
    parts.push('<pitch>');
    parts.push(`<step>${spelling.step}</step>`);
    if (spelling.alter !== 0) parts.push(`<alter>${spelling.alter}</alter>`);
    parts.push(`<octave>${spelling.octave}</octave>`);
    parts.push('</pitch>');
  }
  parts.push(`<duration>${ticks}</duration>`);
  if (prevTie && note.pitch !== REST && previousPitch === note.pitch) {
    parts.push('<tie type="stop"/>');
  }
  if (note.tie && note.pitch !== REST) parts.push('<tie type="start"/>');
  parts.push('<voice>1</voice>');
  parts.push(`<type>${durationTypeFor(display.base)}</type>`);
  if (display.dotted) parts.push('<dot/>');
  if (note.pitch === REST) parts.push('<stem>none</stem>');
  if (note.lyric) {
    parts.push(`<lyric number="1"><syllabic>single</syllabic><text>${xmlEscape(note.lyric)}</text></lyric>`);
  }
  const ties: string[] = [];
  if (prevTie && note.pitch !== REST && previousPitch === note.pitch) ties.push('<tied type="stop"/>');
  if (note.tie && note.pitch !== REST) ties.push('<tied type="start"/>');
  if (ties.length > 0) parts.push(`<notations>${ties.join('')}</notations>`);
  parts.push('</note>');
  return parts.join('');
}

function graceNoteToXml(grace: NonNullable<Note['grace']>, key: number): string {
  const spelling = spellingForPitch(grace.pitch, key);
  const parts: string[] = ['<note>', '<grace/>', '<pitch>'];
  parts.push(`<step>${spelling.step}</step>`);
  if (spelling.alter !== 0) parts.push(`<alter>${spelling.alter}</alter>`);
  parts.push(`<octave>${spelling.octave}</octave>`);
  parts.push('</pitch>');
  parts.push('<voice>1</voice>', '<type>16th</type>');
  parts.push('</note>');
  return parts.join('');
}

/** Export a score to MusicXML 4.0 partwise format. */
export function exportMusicXML(score: Score): string {
  const key = normalizeKey(score.key);
  const fifths = FIFTHS_BY_KEY[key] ?? 0;
  const capacity = measureCapacity(score.timeSignature);
  const parts: string[] = [];
  parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  parts.push(
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
  );
  parts.push('<score-partwise version="4.0">');
  if (score.title) parts.push(`<work><work-title>${xmlEscape(score.title)}</work-title></work>`);
  if (score.composer) {
    parts.push(
      `<identification><creator type="composer">${xmlEscape(score.composer)}</creator><encoding><software>duoscore</software></encoding></identification>`,
    );
  }
  parts.push('<part-list>');
  score.tracks.forEach((track, trackIndex) => {
    const id = `P${trackIndex + 1}`;
    parts.push(
      `<score-part id="${id}"><part-name>${xmlEscape(track.name || `Track ${trackIndex + 1}`)}</part-name></score-part>`,
    );
  });
  parts.push('</part-list>');

  score.tracks.forEach((track, trackIndex) => {
    const id = `P${trackIndex + 1}`;
    parts.push(`<part id="${id}">`);
    const measures = splitMeasures(track.notes, capacity);
    const measureCount = Math.max(1, measures.length);
    for (let mIndex = 0; mIndex < measureCount; mIndex++) {
      const measure = measures[mIndex];
      parts.push(`<measure number="${mIndex + 1}">`);
      if (mIndex === 0) {
        parts.push('<attributes>');
        parts.push(`<divisions>${DIVISIONS}</divisions>`);
        parts.push('<key>');
        parts.push(`<fifths>${fifths}</fifths>`);
        parts.push('<mode>major</mode>');
        parts.push('</key>');
        parts.push('<time>');
        parts.push(`<beats>${score.timeSignature[0]}</beats>`);
        parts.push(`<beat-type>${score.timeSignature[1]}</beat-type>`);
        parts.push('</time>');
        parts.push('<clef><sign>G</sign><line>2</line></clef>');
        parts.push('</attributes>');
        parts.push('<direction placement="above"><direction-type><metronome>');
        parts.push('<beat-unit>quarter</beat-unit>');
        parts.push(`<per-minute>${score.tempo}</per-minute>`);
        parts.push('</metronome></direction-type><sound tempo="' + score.tempo + '"/></direction>');
      }
      if (!measure || measure.notes.length === 0) {
        // Empty / padding measure: full-measure rest.
        const ticks = Math.round(capacity * DIVISIONS);
        parts.push(`<note><rest measure="yes"/><duration>${ticks}</duration><voice>1</voice></note>`);
      } else {
        measure.notes.forEach((measureNote, index) => {
          const prev = index > 0 ? measure.notes[index - 1].note : null;
          const previousPitch = prev && prev.pitch !== REST ? prev.pitch : null;
          const prevTie = !!prev?.tie;
          if (measureNote.note.grace) {
            parts.push(graceNoteToXml(measureNote.note.grace, key));
          }
          parts.push(noteToXml(measureNote.note, key, previousPitch, prevTie));
        });
      }
      parts.push('</measure>');
    }
    parts.push('</part>');
  });

  parts.push('</score-partwise>');
  return parts.join('\n');
}

function childText(element: Element | null, tag: string): string | null {
  if (!element) return null;
  const child = element.getElementsByTagName(tag)[0];
  return child ? (child.textContent ?? '').trim() : null;
}

function directChildren(parent: Element, tag: string): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.tagName === tag) result.push(child);
  }
  return result;
}

function pitchFromXmlElement(pitchEl: Element): number {
  const step = (childText(pitchEl, 'step') ?? 'C').toUpperCase();
  const alter = Number(childText(pitchEl, 'alter') ?? '0') || 0;
  const octave = Number(childText(pitchEl, 'octave') ?? '4') || 4;
  const pc = (STEP_TO_PC[step] ?? 0) + alter;
  return Math.max(0, Math.min(127, (octave + 1) * 12 + pc));
}

/** Import MusicXML (partwise) into a duoscore Score. */
export function importMusicXML(xml: string): Score {
  const Parser = (globalThis as unknown as { DOMParser?: typeof DOMParser }).DOMParser;
  if (!Parser) throw new Error('DOMParser is not available in this environment');
  const doc = new Parser().parseFromString(xml, 'application/xml');
  const parseError = doc.getElementsByTagName('parsererror')[0];
  if (parseError) throw new Error(`Invalid MusicXML: ${parseError.textContent?.trim() ?? 'parse error'}`);
  const root = doc.documentElement;
  if (!root) throw new Error('Invalid MusicXML: empty document');

  const workTitleElement = doc.getElementsByTagName('work-title')[0];
  const titleText = workTitleElement?.textContent?.trim();
  const movementTitle = doc.getElementsByTagName('movement-title')[0]?.textContent?.trim();
  const composerEl = Array.from(doc.getElementsByTagName('creator')).find(
    (el) => el.getAttribute('type') === 'composer',
  );
  const composer = composerEl?.textContent?.trim() || undefined;

  const partNames = new Map<string, string>();
  for (const scorePart of Array.from(doc.getElementsByTagName('score-part'))) {
    const id = scorePart.getAttribute('id');
    if (id) partNames.set(id, childText(scorePart, 'part-name') || id);
  }

  const partElements = Array.from(doc.getElementsByTagName('part'));
  const tracks: Array<{ name: string; notes: Note[] }> = [];

  let scoreKey: number | null = null;
  let timeSignature: [number, number] | null = null;
  let tempo: number | null = null;

  for (let pIndex = 0; pIndex < partElements.length; pIndex++) {
    const partEl = partElements[pIndex];
    const partId = partEl.getAttribute('id') ?? '';
    const notes: Note[] = [];
    let divisions = 1;
    let pendingGrace: NonNullable<Note['grace']> | null = null;

    for (const measure of directChildren(partEl, 'measure')) {
      for (const child of Array.from(measure.children)) {
        if (child.tagName === 'attributes') {
          const div = childText(child, 'divisions');
          if (div) {
            const parsed = Number(div);
            if (Number.isFinite(parsed) && parsed > 0) divisions = parsed;
          }
          const keyEl = directChildren(child, 'key')[0];
          if (keyEl && scoreKey === null) {
            const fifthsText = childText(keyEl, 'fifths');
            if (fifthsText !== null) {
              const fifths = Number(fifthsText);
              if (fifths in KEY_BY_FIFTHS) scoreKey = KEY_BY_FIFTHS[fifths];
            }
          }
          const timeEl = directChildren(child, 'time')[0];
          if (timeEl && timeSignature === null) {
            const beats = Number(childText(timeEl, 'beats') ?? 4);
            const beatType = Number(childText(timeEl, 'beat-type') ?? 4);
            if (Number.isFinite(beats) && Number.isFinite(beatType)) timeSignature = [beats, beatType];
          }
        } else if (child.tagName === 'sound') {
          const bpm = Number(child.getAttribute('tempo'));
          if (tempo === null && Number.isFinite(bpm) && bpm > 0) tempo = Math.round(bpm);
        } else if (child.tagName === 'direction') {
          if (tempo === null) {
            const perMinute = childText(child, 'per-minute');
            if (perMinute) {
              const bpm = Number(perMinute);
              if (Number.isFinite(bpm) && bpm > 0) tempo = Math.round(bpm);
            }
          }
        } else if (child.tagName === 'note') {
          if (directChildren(child, 'chord').length > 0) continue; // chords are out of scope for the flat model
          if (directChildren(child, 'grace').length > 0) {
            const gracePitchEl = directChildren(child, 'pitch')[0];
            if (gracePitchEl) pendingGrace = { pitch: pitchFromXmlElement(gracePitchEl) };
            continue;
          }
          const durationText = childText(child, 'duration');
          const durationTicks = Number(durationText ?? '0');
          const quarterBeats = Number.isFinite(durationTicks) && durationTicks > 0 ? durationTicks / divisions : 1;
          const isRest = directChildren(child, 'rest').length > 0;
          const pitchEl = directChildren(child, 'pitch')[0];
          if (isRest || !pitchEl) {
            pendingGrace = null;
            notes.push(createRest(quarterBeats));
            continue;
          }
          const pitch = pitchFromXmlElement(pitchEl);
          const lyricText = childText(child, 'text');
          const ties = directChildren(child, 'tie').map((t) => t.getAttribute('type'));
          if (ties.length === 0) {
            const notations = directChildren(child, 'notations')[0];
            if (notations) {
              for (const tied of directChildren(notations, 'tied')) ties.push(tied.getAttribute('type'));
            }
          }
          const note = createNote(pitch, quarterBeats, {
            lyric: lyricText ?? undefined,
            tie: ties.includes('start'),
            grace: pendingGrace ?? undefined,
          });
          pendingGrace = null;
          notes.push(note);
        }
      }
    }

    if (notes.length > 0 || partElements.length === 1) {
      tracks.push({ name: partNames.get(partId) ?? `Track ${pIndex + 1}`, notes });
    }
  }

  return createEmptyScore({
    key: scoreKey ?? 0,
    timeSignature: timeSignature ?? [4, 4],
    tempo: tempo ?? 100,
    title: titleText || movementTitle || undefined,
    composer,
    tracks: tracks.length > 0 ? tracks : [{ name: 'Melody', notes: [] }],
  });
}

export { scoreFromJSON, scoreToJSON };
export const importJSON = scoreFromJSON;
export const exportJSON = scoreToJSON;

export interface IOHelpers {
  importJSON: typeof scoreFromJSON;
  exportJSON: typeof scoreToJSON;
  importMusicXML: typeof importMusicXML;
  exportMusicXML: typeof exportMusicXML;
  importMIDI: typeof importMIDI;
  exportMIDI: typeof exportMIDI;
  exportSVG: typeof exportSVG;
  exportSVGBlob: typeof exportSVGBlob;
  exportPNG: typeof exportPNG;
  exportPNGBlob: typeof exportPNGBlob;
  exportPDF: typeof exportPDF;
  exportPDFBlob: typeof exportPDFBlob;
}

export const io: IOHelpers = {
  importJSON: scoreFromJSON,
  exportJSON: scoreToJSON,
  importMusicXML,
  exportMusicXML,
  importMIDI,
  exportMIDI,
  exportSVG,
  exportSVGBlob,
  exportPNG,
  exportPNGBlob,
  exportPDF,
  exportPDFBlob,
};
