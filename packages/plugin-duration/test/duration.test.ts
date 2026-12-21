import { afterEach, describe, expect, it } from 'vitest';
import { createEmptyScore, createNote } from '@duoscore/core';
import { createEditor, type DuoScoreEditor } from '@duoscore/editor';
import { PLUGIN_ID, createExtension } from '../src';

describe('duration marks plugin', () => {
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
            notes: [createNote(64, 1), createNote(65, 0.5), createNote(67, 0.5), createNote(60, 1)],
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

  it('adds double dots, ties, fermatas and tremolo in staff and jianpu views', () => {
    const { root, scoreEl } = setup('staff');
    expect(editor!.getExtensions()).toEqual([PLUGIN_ID]);
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    const panel = root.querySelector('.ds-duration-panel') as HTMLElement;
    expect(toolbarButton).toBeTruthy();
    expect(panel.hidden).toBe(true);
    toolbarButton.click();
    expect(panel.hidden).toBe(false);

    editor!.setSelection({ trackIndex: 0, start: 0, end: 3 });
    const doubleDot = root.querySelector('[data-duration-button="double-dot"]') as HTMLButtonElement;
    const tie = root.querySelector('[data-duration-button="tie"]') as HTMLButtonElement;
    const fermata = root.querySelector('[data-duration-button="fermata"]') as HTMLButtonElement;
    const tremolo2 = root.querySelector('[data-duration-button="tremolo:2"]') as HTMLButtonElement;

    doubleDot.click();
    let notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.duration)).toEqual([1.75, 0.875, 0.875]);
    expect(notes.slice(0, 3).map((note) => note.extensions?.[PLUGIN_ID]?.data)).toEqual([
      { doubleDot: true },
      { doubleDot: true },
      { doubleDot: true },
    ]);
    expect(doubleDot.getAttribute('aria-pressed')).toBe('true');
    expect(scoreEl.querySelectorAll('.ds-dur-dot')).toHaveLength(6);
    expect(scoreEl.querySelectorAll('.ds-dur-dots')).toHaveLength(3);

    doubleDot.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.duration)).toEqual([1, 0.5, 0.5]);
    expect(scoreEl.querySelectorAll('.ds-dur-dot')).toHaveLength(0);
    doubleDot.click();

    tie.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).every((note) => note.tie === true)).toBe(true);
    expect(tie.getAttribute('aria-pressed')).toBe('true');
    expect(scoreEl.querySelector('.ds-ties')).toBeTruthy();
    tie.click();
    expect(editor!.getScore().tracks[0].notes.every((note) => note.tie === undefined)).toBe(true);

    fermata.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.extensions?.[PLUGIN_ID]?.data)).toEqual([
      { doubleDot: true, fermata: true },
      { doubleDot: true, fermata: true },
      { doubleDot: true, fermata: true },
    ]);
    expect(scoreEl.querySelectorAll('.ds-dur-fermata')).toHaveLength(3);

    tremolo2.click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes[0].extensions?.[PLUGIN_ID]?.data).toEqual({ doubleDot: true, fermata: true, tremolo: 2 });
    expect(scoreEl.querySelectorAll('.ds-dur-tremolo')).toHaveLength(3);
    expect(scoreEl.querySelectorAll('.ds-dur-tremolo-line')).toHaveLength(6);

    // Export includes plugin overlay.
    expect(editor!.exportSVG()).toContain('ds-dur-fermata');

    // Jianpu renders all marks as well.
    editor!.setView('jianpu');
    expect(scoreEl.querySelector('.ds-view-jianpu')).toBeTruthy();
    expect(scoreEl.querySelectorAll('.ds-dur-fermata')).toHaveLength(3);
    expect(scoreEl.querySelectorAll('.ds-dur-dot')).toHaveLength(6);
    expect(scoreEl.querySelectorAll('.ds-dur-tremolo')).toHaveLength(3);
    expect(scoreEl.innerHTML).not.toContain('NaN');

    // Clear restores original durations and removes all marks + ties.
    (root.querySelector('[data-duration-button="clear"]') as HTMLButtonElement).click();
    notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.duration)).toEqual([1, 0.5, 0.5]);
    expect(notes.slice(0, 3).every((note) => note.extensions?.[PLUGIN_ID] === undefined)).toBe(true);
    expect(notes.every((note) => note.tie === undefined)).toBe(true);
    expect(scoreEl.querySelector('.ds-dur-fermata')).toBeNull();

    editor!.undo();
    expect(editor!.getScore().tracks[0].notes[0].extensions?.[PLUGIN_ID]).toBeDefined();
  });

  it('applies fermata and tremolo during playback and can be disabled', () => {
    const { root } = setup('staff');
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    toolbarButton.click();
    editor!.setSelection({ trackIndex: 0, start: 0, end: 3 });
    (root.querySelector('[data-duration-button="fermata"]') as HTMLButtonElement).click();
    let events = editor!.getPlayer().getTimeline().events;
    expect(events.map((event) => event.durationBeats)).toEqual([1.5, 0.75, 0.75, 1]);

    (root.querySelector('[data-duration-button="tremolo:2"]') as HTMLButtonElement).click();
    events = editor!.getPlayer().getTimeline().events;
    const note0 = events.filter((event) => event.noteIndex === 0);
    expect(note0).toHaveLength(6);
    expect(note0.every((event) => event.pitch === 64)).toBe(true);
    expect(events.filter((event) => event.noteIndex === 1)).toHaveLength(3);

    editor!.setPerformExtensions(false);
    events = editor!.getPlayer().getTimeline().events;
    expect(events).toHaveLength(4);
    expect(events.map((event) => event.durationBeats)).toEqual([1, 0.5, 0.5, 1]);

    editor!.setPerformExtensions(true);
    expect(
      editor!
        .getPlayer()
        .getTimeline()
        .events.filter((event) => event.noteIndex === 0),
    ).toHaveLength(6);
  });

  it('holds a fermata on the final note beyond the notated duration', () => {
    const { root } = setup('staff');
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    toolbarButton.click();
    editor!.setSelection({ trackIndex: 0, start: 3, end: 4 });
    (root.querySelector('[data-duration-button="fermata"]') as HTMLButtonElement).click();
    const timeline = editor!.getPlayer().getTimeline();
    expect(timeline.events[3].durationBeats).toBe(1.5);
    expect(timeline.totalBeats).toBe(3.5);
  });

  it('uses Chinese labels when the editor language is zh', () => {
    const { root } = setup('staff');
    editor!.setLanguage('zh');
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    expect(toolbarButton.textContent).toContain('时值');
    expect((root.querySelector('[data-duration-button="double-dot"]') as HTMLButtonElement).textContent).toBe('复附点');
  });
});
