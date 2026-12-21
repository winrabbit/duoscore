import { describe, expect, it } from 'vitest';
import { createDemoScore, createEmptyScore, createNote, createRest, REST } from '@duoscore/core';
import {
  buildImagePdf,
  exportJSON,
  exportMIDI,
  exportMusicXML,
  exportPDF,
  exportPNG,
  exportPNGBlob,
  exportSVG,
  exportSVGBlob,
  importJSON,
  importMIDI,
  importMusicXML,
  io,
} from '../src';

describe('JSON io', () => {
  it('round-trips scores', () => {
    const score = createDemoScore();
    const parsed = importJSON(exportJSON(score));
    expect(parsed).toEqual(score);
  });
});

describe('MusicXML io', () => {
  it('exports a valid partwise document with metadata', () => {
    const score = createDemoScore();
    const xml = exportMusicXML(score);
    expect(xml).toContain('<score-partwise version="4.0">');
    expect(xml).toContain('<work-title>Ode to Joy</work-title>');
    expect(xml).toContain('Ludwig van Beethoven');
    expect(xml).toContain('<fifths>0</fifths>');
    expect(xml).toContain('<beats>4</beats>');
    expect(xml).toContain('<beat-type>4</beat-type>');
    expect(xml).toContain('<per-minute>96</per-minute>');
    expect(xml).toContain('<step>E</step>');
    expect(xml).toContain('<lyric number="1">');
    expect(xml).toContain('Ode');
    expect(xml).toContain('<tie type="start"/>');
    expect(xml).toContain('<tie type="stop"/>');
    expect(xml).not.toContain('NaN');
  });

  it('round-trips a score through MusicXML', () => {
    const score = createEmptyScore({
      key: 10, // Bb major
      timeSignature: [3, 4],
      tempo: 132,
      title: 'Roundtrip',
      composer: 'Tester',
      tracks: [
        {
          name: 'Melody',
          notes: [
            createNote(70, 1.5, { lyric: 'One' }),
            createNote(72, 0.5),
            createRest(1),
            createNote(65, 2, { lyric: 'Two', tie: false }),
          ],
        },
      ],
    });
    const xml = exportMusicXML(score);
    const parsed = importMusicXML(xml);
    expect(parsed.title).toBe('Roundtrip');
    expect(parsed.composer).toBe('Tester');
    expect(parsed.key).toBe(10);
    expect(parsed.timeSignature).toEqual([3, 4]);
    expect(parsed.tempo).toBe(132);
    expect(parsed.tracks[0].name).toBe('Melody');
    const notes = parsed.tracks[0].notes;
    expect(notes.map((n) => n.pitch)).toEqual([70, 72, REST, 65]);
    expect(notes.map((n) => n.duration)).toEqual([1.5, 0.5, 1, 2]);
    expect(notes[0].lyric).toBe('One');
    expect(notes[3].lyric).toBe('Two');
  });

  it('imports MusicXML with ties and multiple parts', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list>
    <score-part id="P1"><part-name>Right Hand</part-name></score-part>
    <score-part id="P2"><part-name>Left Hand</part-name></score-part>
  </part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>4</divisions><key><fifths>1</fifths></key><time><beats>2</beats><beat-type>4</beat-type></time></attributes>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><tie type="start"/></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><tie type="stop"/></note>
    </measure>
  </part>
  <part id="P2">
    <measure number="1">
      <attributes><divisions>4</divisions></attributes>
      <note><rest/><duration>8</duration></note>
    </measure>
  </part>
</score-partwise>`;
    const parsed = importMusicXML(xml);
    expect(parsed.key).toBe(7);
    expect(parsed.timeSignature).toEqual([2, 4]);
    expect(parsed.tracks).toHaveLength(2);
    expect(parsed.tracks[0].name).toBe('Right Hand');
    expect(parsed.tracks[0].notes.map((n) => n.pitch)).toEqual([67, 67]);
    expect(parsed.tracks[0].notes[0].tie).toBe(true);
    expect(parsed.tracks[1].notes[0].pitch).toBe(REST);
  });

  it('exports and imports MusicXML grace notes', () => {
    const score = createEmptyScore({
      key: 7,
      timeSignature: [2, 4],
      tracks: [
        {
          name: 'Melody',
          notes: [createNote(64, 1, { grace: { pitch: 67 }, lyric: '来' }), createNote(62, 1)],
        },
      ],
    });
    const xml = exportMusicXML(score);
    expect(xml).toContain('<grace/>');
    const parsed = importMusicXML(xml);
    expect(parsed.tracks[0].notes[0].grace).toEqual({ pitch: 67 });
    expect(parsed.tracks[0].notes[1].grace).toBeUndefined();
  });

  it('throws on invalid XML', () => {
    expect(() => importMusicXML('<not-xml')).toThrow();
  });
});

describe('MIDI io', () => {
  function ascii(bytes: Uint8Array, start: number, length: number): string {
    return String.fromCharCode(...Array.from(bytes.subarray(start, start + length)));
  }

  it('exports a valid Standard MIDI File (format 1) with tempo and notes', () => {
    const score = createEmptyScore({
      key: 7,
      timeSignature: [3, 4],
      tempo: 132,
      tracks: [
        {
          name: 'Melody',
          notes: [createNote(67, 1), createNote(69, 1), createRest(1)],
        },
        {
          name: 'Bass',
          notes: [createNote(43, 3)],
        },
      ],
    });
    const bytes = exportMIDI(score);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(ascii(bytes, 0, 4)).toBe('MThd');
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(4)).toBe(6);
    expect(view.getUint16(8)).toBe(1); // format 1
    expect(view.getUint16(10)).toBe(3); // tempo track + 2 score tracks
    expect(view.getUint16(12)).toBe(480);
    // Track chunks follow the header
    expect(ascii(bytes, 14, 4)).toBe('MTrk');
    expect(bytes.includes(0x51)).toBe(true); // set tempo meta event
    expect(io.exportMIDI).toBe(exportMIDI);
  });

  it('round-trips a score through MIDI', () => {
    const score = createEmptyScore({
      key: 7,
      timeSignature: [3, 4],
      tempo: 132,
      tracks: [
        {
          name: 'Melody',
          notes: [createNote(67, 1), createNote(69, 0.5), createNote(71, 0.5), createRest(1)],
        },
      ],
    });
    const parsed = importMIDI(exportMIDI(score));
    expect(parsed.key).toBe(7);
    expect(parsed.timeSignature).toEqual([3, 4]);
    expect(parsed.tempo).toBe(132);
    expect(parsed.tracks).toHaveLength(1);
    expect(parsed.tracks[0].name).toBe('Melody');
    expect(parsed.tracks[0].notes.map((n) => n.pitch)).toEqual([67, 69, 71, REST]);
    expect(parsed.tracks[0].notes.map((n) => n.duration)).toEqual([1, 0.5, 0.5, 1]);
  });

  it('merges tied notes on export and supports multiple tracks', () => {
    const score = createEmptyScore({
      tracks: [
        { name: 'Lead', notes: [createNote(60, 1, { tie: true }), createNote(60, 1), createNote(62, 1)] },
        { name: 'Harmony', notes: [createNote(48, 3)] },
      ],
    });
    const parsed = importMIDI(exportMIDI(score));
    expect(parsed.tracks.map((t) => t.name)).toEqual(['Lead', 'Harmony']);
    expect(parsed.tracks[0].notes.map((n) => n.pitch)).toEqual([60, 62]);
    expect(parsed.tracks[0].notes.map((n) => n.duration)).toEqual([2, 1]);
    expect(parsed.tracks[1].notes[0].pitch).toBe(48);
    expect(parsed.tracks[1].notes[0].duration).toBe(3);
  });

  it('applies playback transformers when exporting MIDI', () => {
    const score = createEmptyScore({
      tracks: [{ name: 'Lead', notes: [createNote(60, 1), createNote(62, 1)] }],
    });
    const bytes = exportMIDI(score, {
      playbackTransformers: [
        {
          id: 'up-octave-and-hold',
          transform: (events) =>
            events.map((event) => ({
              ...event,
              pitch: event.pitch + 12,
              startBeat: event.startBeat * 2,
              durationBeats: event.durationBeats * 2,
              endBeat: event.startBeat * 2 + event.durationBeats * 2,
            })),
        },
      ],
    });
    const parsed = importMIDI(bytes);
    expect(parsed.tracks[0].notes.map((note) => note.pitch)).toEqual([72, 74]);
    expect(parsed.tracks[0].notes.map((note) => note.duration)).toEqual([2, 2]);
  });

  it('rejects invalid MIDI data', () => {
    expect(() => importMIDI(new Uint8Array([1, 2, 3]))).toThrow(/MIDI/);
    expect(() => importMIDI(Uint8Array.from([0x4e, 0x4f, 0x50, 0x45, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toThrow(/MThd/);
  });
});

describe('SVG & PNG io', () => {
  it('exports a standalone themed SVG', () => {
    const score = createEmptyScore({
      title: 'SVG Test',
      key: 7,
      tracks: [{ name: 'M', notes: [createNote(64, 1, { grace: { pitch: 67 } })] }],
    });
    const svg = exportSVG(score, { view: 'jianpu', theme: 'light' });
    expect(svg).toContain('<svg');
    expect(svg).toContain('ds-grace-digit');
    expect(svg).toContain('SVG Test');
    expect(svg).toContain('--duoscore-bg:#fffdf8');
    const dark = exportSVG(score, { view: 'staff', theme: 'dark', watermark: 'Confidential' });
    expect(dark).toContain('ds-view-staff');
    expect(dark).toContain('--duoscore-bg:#171411');
    expect(dark).toContain('ds-watermark');
    expect(dark).toContain('Confidential');
    const hiddenWatermark = exportSVG(score, { watermark: { text: 'Hidden', enabled: false } });
    expect(hiddenWatermark).not.toContain('ds-watermark');
    const blob = exportSVGBlob(score, { view: 'jianpu' });
    expect(blob.type).toContain('image/svg+xml');
    expect(io.exportSVG).toBe(exportSVG);
    expect(io.exportSVGBlob).toBe(exportSVGBlob);
  });

  it('requires a browser environment for rasterized PNG export', async () => {
    const score = createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] });
    const urlApi = URL as unknown as { createObjectURL?: typeof URL.createObjectURL };
    const original = urlApi.createObjectURL;
    urlApi.createObjectURL = undefined;
    try {
      await expect(exportPNG(score)).rejects.toThrow(/browser environment|Canvas/);
      await expect(exportPNGBlob(score)).rejects.toThrow(/browser environment|Canvas/);
    } finally {
      urlApi.createObjectURL = original;
    }
    expect(io.exportPNG).toBe(exportPNG);
    expect(io.exportPNGBlob).toBe(exportPNGBlob);
  });
});

describe('PDF io', () => {
  it('builds a multi-page PDF from JPEG pages', () => {
    const fakeJpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
    const bytes = buildImagePdf(
      [
        { jpeg: fakeJpeg, pixelWidth: 1000, pixelHeight: 1400 },
        { jpeg: fakeJpeg, pixelWidth: 1000, pixelHeight: 300 },
      ],
      { pageWidth: 595.28, pageHeight: 841.89, margin: 36 },
    );
    const text = Array.from(bytes.subarray(0, 4096))
      .map((byte) => String.fromCharCode(byte))
      .join('');
    expect(new TextDecoder().decode(bytes.subarray(0, 8))).toBe('%PDF-1.4');
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('/Count 2');
    expect(text).toContain('/Subtype /Image');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(new TextDecoder().decode(bytes.subarray(bytes.length - 8))).toContain('%%EOF');
    expect(io.exportPDF).toBe(exportPDF);
  });

  it('requires a browser environment for rasterized PDF export', async () => {
    const score = createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] });
    const urlApi = URL as unknown as { createObjectURL?: typeof URL.createObjectURL };
    const original = urlApi.createObjectURL;
    urlApi.createObjectURL = undefined;
    try {
      await expect(exportPDF(score)).rejects.toThrow(/browser environment|Canvas/);
    } finally {
      urlApi.createObjectURL = original;
    }
  });
});
