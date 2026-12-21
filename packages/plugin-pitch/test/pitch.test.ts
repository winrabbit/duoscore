import { afterEach, describe, expect, it } from 'vitest';
import { createEmptyScore, createNote } from '@duoscore/core';
import { createEditor, type DuoScoreEditor } from '@duoscore/editor';
import { importMIDI } from '@duoscore/io';
import { PLUGIN_ID, createExtension } from '../src';

describe('pitch marks plugin', () => {
  let container: HTMLDivElement;
  let editor: DuoScoreEditor | null = null;

  afterEach(() => {
    editor?.destroy();
    editor = null;
    container?.remove();
    document.body.innerHTML = '';
  });

  function setup(view: 'staff' | 'jianpu' = 'staff') {
    container = document.createElement('div');
    document.body.appendChild(container);
    editor = createEditor({
      container,
      score: createEmptyScore({
        tracks: [
          {
            name: 'M',
            notes: [
              createNote(64, 1, { lyric: 'la' }),
              createNote(65, 1, { lyric: 'la' }),
              createNote(67, 1, { lyric: 'la' }),
              createNote(60, 1, { lyric: 'la' }),
            ],
          },
        ],
      }),
      view,
      lang: 'en',
      extensions: [createExtension()],
    });
    const root = (editor as unknown as { root: HTMLElement }).root;
    const scoreEl = (editor as unknown as { scoreEl: HTMLElement }).scoreEl;
    return { root, scoreEl };
  }

  it('applies accidentals with explicit spelling and renders octave marks in both views', () => {
    const { root, scoreEl } = setup('staff');
    expect(editor!.getExtensions()).toEqual([PLUGIN_ID]);
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    const panel = root.querySelector('.ds-pitch-panel') as HTMLElement;
    expect(toolbarButton).toBeTruthy();
    expect(panel.hidden).toBe(true);
    toolbarButton.click();
    expect(panel.hidden).toBe(false);

    editor!.setSelection({ trackIndex: 0, start: 0, end: 3 });
    const flat = root.querySelector('[data-pitch-button="accidental:flat"]') as HTMLButtonElement;
    const sharp = root.querySelector('[data-pitch-button="accidental:sharp"]') as HTMLButtonElement;
    const doubleSharp = root.querySelector('[data-pitch-button="accidental:double-sharp"]') as HTMLButtonElement;
    const natural = root.querySelector('[data-pitch-button="accidental:natural"]') as HTMLButtonElement;

    flat.click();
    let notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.pitch)).toEqual([63, 64, 66]);
    expect(notes.slice(0, 3).map((note) => note.spelling)).toEqual([
      { degree: 3, accidental: 'b', octave: 0 },
      { degree: 4, accidental: 'b', octave: 0 },
      { degree: 5, accidental: 'b', octave: 0 },
    ]);
    expect(notes.slice(0, 3).map((note) => note.extensions?.[PLUGIN_ID]?.data)).toEqual([
      { accidental: 'flat' },
      { accidental: 'flat' },
      { accidental: 'flat' },
    ]);
    expect(flat.getAttribute('aria-pressed')).toBe('true');
    expect(scoreEl.querySelectorAll('.ds-accidental')).toHaveLength(3);
    expect(Array.from(scoreEl.querySelectorAll('.ds-accidental')).map((el) => el.textContent)).toEqual(['b', 'b', 'b']);

    // Switching to sharp uses the natural base of the same degree.
    sharp.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.pitch)).toEqual([65, 66, 68]);
    expect(notes.slice(0, 3).map((note) => note.spelling?.accidental)).toEqual(['#', '#', '#']);
    expect(sharp.getAttribute('aria-pressed')).toBe('true');
    expect(flat.getAttribute('aria-pressed')).toBe('false');

    doubleSharp.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.pitch)).toEqual([66, 67, 69]);
    expect(notes.slice(0, 3).map((note) => note.spelling?.accidental)).toEqual(['##', '##', '##']);
    expect(Array.from(scoreEl.querySelectorAll('.ds-accidental')).map((el) => el.textContent)).toEqual([
      '##',
      '##',
      '##',
    ]);

    natural.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.pitch)).toEqual([64, 65, 67]);
    expect(notes.slice(0, 3).map((note) => note.spelling?.accidental)).toEqual(['n', 'n', 'n']);
    expect(Array.from(scoreEl.querySelectorAll('.ds-accidental')).map((el) => el.textContent)).toEqual(['♮', '♮', '♮']);

    // Clicking the same accidental again toggles it off and restores the natural pitch.
    natural.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.spelling)).toEqual([undefined, undefined, undefined]);
    expect(natural.getAttribute('aria-pressed')).toBe('false');

    // Octave markings span the selected range in both views.
    const ottava = root.querySelector('[data-pitch-button="ottava:8va"]') as HTMLButtonElement;
    ottava.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.extensions?.[PLUGIN_ID]?.data)).toEqual([
      { ottava: '8va' },
      { ottava: '8va' },
      { ottava: '8va' },
    ]);
    expect(scoreEl.querySelector('.ds-pitch-ottava[data-ottava="8va"]')).toBeTruthy();
    expect(editor!.exportSVG({ view: 'jianpu' })).toContain('ds-pitch-ottava');

    editor!.setView('jianpu');
    expect(scoreEl.querySelector('.ds-view-jianpu')).toBeTruthy();
    expect(scoreEl.querySelector('.ds-pitch-ottava[data-ottava="8va"]')).toBeTruthy();
    expect(scoreEl.innerHTML).not.toContain('NaN');

    // Below-note octave marks are placed below lyrics instead of overlapping them.
    const lowOttava = root.querySelector('[data-pitch-button="ottava:15mb"]') as HTMLButtonElement;
    lowOttava.click();
    const lowMark = scoreEl.querySelector('.ds-pitch-ottava[data-ottava="15mb"]');
    expect(lowMark).toBeTruthy();
    const labelY = Number(lowMark?.querySelector('text')?.getAttribute('y'));
    const lyricY = Number(scoreEl.querySelector('[data-note-index="0"] .ds-lyric')?.getAttribute('y'));
    expect(labelY).toBeGreaterThan(lyricY + 8);

    // Clear removes marks.
    flat.click();
    expect(scoreEl.querySelector('.ds-pitch-ottava')).toBeTruthy();
    (root.querySelector('[data-pitch-button="clear"]') as HTMLButtonElement).click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).every((note) => note.extensions?.[PLUGIN_ID] === undefined)).toBe(true);
    expect(notes.slice(0, 3).every((note) => note.spelling === undefined)).toBe(true);
    expect(scoreEl.querySelector('.ds-pitch-ottava')).toBeNull();

    editor!.undo();
    expect(editor!.getScore().tracks[0].notes[0].extensions?.[PLUGIN_ID]).toBeDefined();
  });

  it('applies accidentals and octave marks during playback and can be disabled', () => {
    const { root } = setup('staff');
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    toolbarButton.click();
    editor!.setSelection({ trackIndex: 0, start: 0, end: 3 });
    (root.querySelector('[data-pitch-button="accidental:flat"]') as HTMLButtonElement).click();
    expect(editor!.getPlayer().getTimeline().events[0].pitch).toBe(63);

    (root.querySelector('[data-pitch-button="ottava:8va"]') as HTMLButtonElement).click();
    let events = editor!.getPlayer().getTimeline().events;
    expect(events[0].pitch).toBe(75);
    expect(events[3].pitch).toBe(60);

    editor!.setPerformExtensions(false);
    events = editor!.getPlayer().getTimeline().events;
    expect(events[0].pitch).toBe(63); // accidental pitch still applies; only octave mark ignored
    expect(events[3].pitch).toBe(60);

    editor!.setPerformExtensions(true);
    (root.querySelector('[data-pitch-button="ottava:15mb"]') as HTMLButtonElement).click();
    expect(editor!.getPlayer().getTimeline().events[0].pitch).toBe(39);

    // MIDI export follows the same performed octave pitch and can be toggled off.
    expect(importMIDI(editor!.exportMIDI()).tracks[0].notes[0].pitch).toBe(39);
    editor!.setPerformExtensions(false);
    expect(importMIDI(editor!.exportMIDI()).tracks[0].notes[0].pitch).toBe(63);
  });

  it('uses Chinese labels when the editor language is zh', () => {
    const { root } = setup('staff');
    editor!.setLanguage('zh');
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    expect(toolbarButton.textContent).toContain('音高');
    expect((root.querySelector('[data-pitch-button="accidental:flat"]') as HTMLButtonElement).textContent).toBe('降号');
  });
});
