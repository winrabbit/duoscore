import { describe, expect, it } from 'vitest';
import { createDemoScore, createEmptyScore, createNote, createRest } from '@duoscore/core';
import { layoutJianpu, render, renderStaff, renderWithLayout } from '../src';

describe('jianpu rendering', () => {
  it('renders an SVG with key, time signature, tempo and notes', () => {
    const score = createDemoScore();
    const svg = render(score, 'jianpu');
    expect(svg).toContain('<svg');
    expect(svg).toContain('1=C');
    expect(svg).toContain('4/4');
    expect(svg).toContain('♩ = 96');
    expect(svg).toContain('data-note-index="0"');
    expect(svg).toContain('data-note-index="29"');
    expect(svg).toContain('Ode to Joy');
    // Title is 28px bold with extra top breathing room
    expect(svg).toContain('class="ds-title"');
    expect(svg).toContain('font-size="28"');
    expect(svg).toContain('font-weight="700"');
    expect((svg.match(/class="ds-digit"/g) ?? []).length).toBe(30);
  });

  it('escapes user text in lyrics and title', () => {
    const score = createEmptyScore({
      title: '<script>alert(1)</script>',
      tracks: [{ name: 'M', notes: [createNote(60, 1, { lyric: 'a & b' })] }],
    });
    const svg = render(score, 'jianpu');
    expect(svg).not.toContain('<script>alert(1)</script>');
    expect(svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(svg).toContain('a &amp; b');
  });

  it('renders underlines for eighth and sixteenth notes', () => {
    const score = createEmptyScore({
      tracks: [
        {
          name: 'M',
          notes: [createNote(60, 0.5), createNote(62, 0.5), createNote(64, 0.25), createNote(65, 0.25)],
        },
      ],
    });
    const svg = render(score, 'jianpu');
    // 2 eighth notes + 2 groups of 16ths => level 1 has 2 lines, level 2 has 1 line
    expect(svg).toContain('class="ds-underlines"');
    expect((svg.match(/<line/g) ?? []).length).toBeGreaterThan(4);
  });

  it('renders octave dots, augmentation dots, rests and ties', () => {
    const score = createEmptyScore({
      tracks: [
        {
          name: 'M',
          notes: [createNote(72, 1.5), createNote(48, 1, { tie: true }), createRest(1), createNote(48, 0.5)],
        },
      ],
    });
    const svg = render(score, 'jianpu');
    expect(svg).toContain('class="ds-octave-dot"');
    expect(svg).toContain('class="ds-dot"');
    expect(svg).toContain('>0</text>');
    expect(svg).toContain('class="ds-ties"');
  });

  it('wraps measures according to width', () => {
    const score = createDemoScore();
    const wide = layoutJianpu(score, { width: 1200 });
    const narrow = layoutJianpu(score, { width: 360 });
    const systems = (layout: ReturnType<typeof layoutJianpu>) => new Set(layout.notes.map((n) => n.systemIndex)).size;
    expect(systems(narrow)).toBeGreaterThan(systems(wide));
    expect(narrow.result.height).toBeGreaterThan(wide.result.height);
  });

  it('applies cursor, active, selection and playing classes', () => {
    const score = createDemoScore();
    const svg = render(score, 'jianpu', {
      cursor: 3,
      activeNote: 2,
      selection: { trackIndex: 0, start: 4, end: 8 },
      playingIndex: 5,
    });
    expect(svg).toContain('class="ds-cursor"');
    expect(svg).toContain('is-active');
    expect(svg).toContain('is-selected');
    expect(svg).toContain('is-playing');
  });

  it('uses extension dashes for long notes and the printed-style header', () => {
    const score = createEmptyScore({
      key: 0,
      timeSignature: [4, 4],
      tracks: [
        {
          name: 'M',
          notes: [createNote(60, 2), createNote(62, 3), createNote(64, 4), createNote(65, 1)],
        },
      ],
    });
    const svg = render(score, 'jianpu');
    // half note: 1 dash, dotted half: 2 dashes, whole: 3 dashes
    expect((svg.match(/class="ds-dash"/g) ?? []).length).toBe(6);
    expect(svg).toContain('data-dashes="1"');
    expect(svg).toContain('data-dashes="2"');
    expect(svg).toContain('data-dashes="3"');
    expect(svg).toContain('ds-key');
    expect(svg).toContain('aria-label="1=C"');
    expect(svg).toContain('aria-label="4/4"');
    expect(svg).toContain('class="ds-time-line"');
    // Dotted-half (duration 3) is written with dashes rather than a dot
    expect(svg).not.toContain('class="ds-dot"');
  });

  it('draws selection as a continuous band per system', () => {
    const score = createEmptyScore({
      tracks: [
        {
          name: 'M',
          notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1), createNote(65, 1), createNote(67, 1)],
        },
      ],
    });
    const svg = render(score, 'jianpu', { selection: { trackIndex: 0, start: 1, end: 4 } });
    expect(svg).toContain('class="ds-selection-band"');
    expect(svg).toContain('ds-view-jianpu');
    expect((svg.match(/class="ds-note-group is-selected"/g) ?? []).length).toBe(3);
  });

  it('draws separate bands for non-contiguous multi-selection', () => {
    const score = createEmptyScore({
      tracks: [
        {
          name: 'M',
          notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1), createNote(65, 1)],
        },
      ],
    });
    const svg = render(score, 'jianpu', {
      selection: { trackIndex: 0, start: 0, end: 4, indices: [0, 2] },
    });
    expect((svg.match(/class="ds-selection-band"/g) ?? []).length).toBe(2);
    expect((svg.match(/class="ds-note-group is-selected"/g) ?? []).length).toBe(2);
    expect(svg).toContain('data-note-index="0"');
    const staffSvg = render(score, 'staff', {
      selection: { trackIndex: 0, start: 0, end: 4, indices: [1, 3] },
    });
    expect((staffSvg.match(/class="ds-selection-band"/g) ?? []).length).toBe(2);
    expect((staffSvg.match(/class="ds-note-group is-selected"/g) ?? []).length).toBe(2);
  });

  it('renders grace notes in jianpu and staff views', () => {
    const score = createEmptyScore({
      key: 7,
      tracks: [{ name: 'M', notes: [createNote(64, 1, { grace: { pitch: 67 } })] }],
    });
    const jianpu = render(score, 'jianpu');
    expect(jianpu).toContain('class="ds-grace-digit"');
    expect(jianpu).toContain('class="ds-grace-hook"');
    expect(jianpu).toContain('class="ds-grace-underline"');
    const staff = render(score, 'staff');
    expect(staff).toContain('class="ds-grace-notehead"');
    expect(staff).toContain('class="ds-grace-slash"');
    expect(staff).not.toContain('NaN');
  });

  it('renders an optional watermark and respects enabled=false', () => {
    const score = createDemoScore();
    const withString = render(score, 'jianpu', { watermark: 'Internal Draft' });
    expect(withString).toContain('class="ds-watermark"');
    expect(withString).toContain('Internal Draft');
    const withOptions = render(score, 'staff', {
      watermark: { text: 'A & B', opacity: 0.2, fontSize: 40, angle: -20, color: '#ff0000' },
    });
    expect(withOptions).toContain('A &amp; B');
    expect(withOptions).toContain('opacity="0.2"');
    expect(withOptions).toContain('rotate(-20)');
    const hidden = render(score, 'jianpu', { watermark: { text: 'Hidden', enabled: false } });
    expect(hidden).not.toContain('ds-watermark');
    const empty = render(score, 'jianpu', { watermark: '   ' });
    expect(empty).not.toContain('ds-watermark');
  });

  it('renders an empty score gracefully', () => {
    const score = createEmptyScore();
    const svg = render(score, 'jianpu');
    expect(svg).toContain('<svg');
    expect(svg).toContain('1=C');
    expect(svg).not.toContain('NaN');
    expect(renderWithLayout(score).result.height).toBeGreaterThan(100);
  });
});

describe('staff rendering', () => {
  it('renders a staff SVG with notes and lyrics', () => {
    const score = createDemoScore();
    const result = renderStaff(score, { width: 900 });
    expect(result.view).toBe('staff');
    expect(result.svg).toContain('ds-staff-line');
    expect(result.svg).toContain('data-note-index="0"');
    expect(result.svg).toContain('Ode to Joy');
    expect(result.svg).not.toContain('NaN');
  });

  it('renders rests, key signatures and ties without errors', () => {
    const score = createEmptyScore({
      key: 7,
      tracks: [
        {
          name: 'M',
          notes: [createRest(1), createNote(66, 0.5), createNote(66, 0.5, { tie: true }), createNote(66, 1)],
        },
      ],
    });
    const result = render(score, 'staff');
    expect(result).toContain('ds-clef');
    expect(result).toContain('ds-key-sig');
    expect(result).toContain('ds-ties');
    expect(result).not.toContain('NaN');
  });

  it('renders both views from the same model with the same printed-style header', () => {
    const score = createDemoScore();
    const jianpu = render(score, 'jianpu');
    const staff = render(score, 'staff');
    expect(jianpu).toContain('ds-digit');
    expect(staff).toContain('ds-notehead');
    for (const svg of [jianpu, staff]) {
      expect(svg).toContain('aria-label="1=C"');
      expect(svg).toContain('class="ds-time-line"');
      expect(svg).toContain('♩ = 96');
      expect(svg).toContain('ds-composer');
    }
  });

  it('reserves extra vertical row space when extension overlays are present', () => {
    const score = createEmptyScore({
      tracks: [{ name: 'M', notes: [createNote(60, 1, { lyric: 'la' }), createNote(62, 1)] }],
    });
    const layer = { id: 'test.overlay', render: () => '<text class="test-overlay">x</text>' };
    const jianpuBase = layoutJianpu(score);
    const jianpuExt = layoutJianpu(score, { extensions: [layer] });
    expect(jianpuExt.measures[0].height).toBeGreaterThan(jianpuBase.measures[0].height);
    const staffBase = renderWithLayout(score, { view: 'staff' });
    const staffExt = renderWithLayout(score, { view: 'staff', extensions: [layer] });
    expect(staffExt.measures[0].height).toBeGreaterThan(staffBase.measures[0].height);
    expect(staffExt.result.svg).toContain('test-overlay');
  });

  it('renders explicit note spelling in jianpu and staff views', () => {
    const score = createEmptyScore({
      key: 0,
      tracks: [
        {
          name: 'M',
          notes: [
            createNote(63, 1, { spelling: { degree: 3, accidental: 'b', octave: 0 } }),
            createNote(68, 1, { spelling: { degree: 4, accidental: '##', octave: 0 } }),
            createNote(64, 1, { spelling: { degree: 3, accidental: 'n', octave: 0 } }),
          ],
        },
      ],
    });
    const jianpu = render(score, 'jianpu');
    expect((jianpu.match(/class="ds-digit"/g) ?? []).length).toBe(3);
    expect(jianpu).toContain('>b</text>');
    expect(jianpu).toContain('>##</text>');
    expect(jianpu).toContain('>♮</text>');
    expect(jianpu.match(/class="ds-digit"[^>]*>3<\/text>/g)?.length).toBe(2);

    const staff = render(score, 'staff');
    expect(staff).toContain('ds-accidental');
    expect(staff).toContain('>b</text>');
    expect(staff).toContain('>##</text>');
    expect(staff).toContain('>♮</text>');
    expect(staff).not.toContain('NaN');
  });

  it('exposes measure boxes and renders extension overlay layers after core notation', () => {
    const score = createEmptyScore({
      extensions: { studio: { version: 1, data: { mark: 'f' } } },
      tracks: [
        {
          name: 'M',
          notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1), createNote(65, 1)],
        },
      ],
    });
    const contexts: Array<{ view: string; measures: number; notes: number; data: unknown }> = [];
    const extension = {
      id: 'studio',
      render: (context: { view: string; measures: unknown[]; notes: unknown[]; extension?: { data: unknown } }) => {
        contexts.push({
          view: context.view,
          measures: context.measures.length,
          notes: context.notes.length,
          data: context.extension?.data,
        });
        return '<text class="studio-overlay" x="1" y="1">overlay</text>';
      },
    };
    const jianpu = renderWithLayout(score, { view: 'jianpu', extensions: [extension] });
    expect(jianpu.measures).toHaveLength(1);
    expect(jianpu.measures[0]).toMatchObject({ index: 0, startBeat: 0, endBeat: 4, systemIndex: 0 });
    expect(jianpu.measures[0].width).toBeGreaterThan(0);
    expect(jianpu.result.svg).toContain('class="ds-extension-layer"');
    expect(jianpu.result.svg).toContain('data-extension="studio"');
    expect(jianpu.result.svg).toContain('studio-overlay');

    const staff = renderWithLayout(score, { view: 'staff', extensions: [extension] });
    expect(staff.measures).toHaveLength(1);
    expect(staff.result.svg).toContain('class="ds-extension-layer"');
    expect(contexts).toEqual([
      { view: 'jianpu', measures: 1, notes: 4, data: { mark: 'f' } },
      { view: 'staff', measures: 1, notes: 4, data: { mark: 'f' } },
    ]);

    // A throwing extension must not break core rendering.
    const bad = {
      id: 'studio',
      render: () => {
        throw new Error('boom');
      },
    };
    const safe = renderWithLayout(score, { view: 'staff', extensions: [bad] });
    expect(safe.result.svg).toContain('ds-notehead');
    expect(safe.result.svg).not.toContain('ds-extension-layer');
  });

  it('draws staff selection as a continuous band per system', () => {
    const score = createEmptyScore({
      tracks: [
        {
          name: 'M',
          notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1), createNote(65, 1)],
        },
      ],
    });
    const svg = render(score, 'staff', { selection: { trackIndex: 0, start: 1, end: 4 } });
    expect(svg).toContain('ds-view-staff');
    expect(svg).toContain('class="ds-selection-band"');
    expect((svg.match(/class="ds-note-group is-selected"/g) ?? []).length).toBe(3);
  });
});
