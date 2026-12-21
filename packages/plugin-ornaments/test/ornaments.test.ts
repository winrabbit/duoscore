import { afterEach, describe, expect, it } from 'vitest';
import { createEmptyScore, createNote } from '@duoscore/core';
import { createEditor, type DuoScoreEditor } from '@duoscore/editor';
import { PLUGIN_ID, createExtension } from '../src';

describe('ornaments & articulations plugin', () => {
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
            notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1), createNote(65, 1)],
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

  it('adds and removes articulations, ornaments and slurs in staff and jianpu views', () => {
    const { root, scoreEl } = setup('staff');
    expect(editor!.getExtensions()).toEqual([PLUGIN_ID]);
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    const panel = root.querySelector('[data-extension-panel="panel"]') as HTMLElement;
    const panelContent = root.querySelector('.ds-orn-panel') as HTMLElement;
    expect(toolbarButton).toBeTruthy();
    expect(panel).toBeTruthy();
    expect(panelContent).toBeTruthy();
    expect(panelContent.hidden).toBe(false);

    editor!.setSelection({ trackIndex: 0, start: 0, end: 3 });
    const staccato = root.querySelector('[data-orn-button="articulation:staccato"]') as HTMLButtonElement;
    const accent = root.querySelector('[data-orn-button="articulation:accent"]') as HTMLButtonElement;
    expect(staccato.disabled).toBe(false);
    expect(staccato.getAttribute('aria-pressed')).toBe('false');

    staccato.click();
    accent.click();
    const notes = editor!.getScore().tracks[0].notes;
    expect(notes.slice(0, 3).map((note) => note.extensions?.[PLUGIN_ID]?.data)).toEqual([
      { articulations: ['staccato', 'accent'] },
      { articulations: ['staccato', 'accent'] },
      { articulations: ['staccato', 'accent'] },
    ]);
    expect(notes[3].extensions).toBeUndefined();
    expect(staccato.getAttribute('aria-pressed')).toBe('true');
    expect(scoreEl.querySelectorAll('.ds-orn-articulation')).toHaveLength(6);

    // Toggle staccato back off for the selection.
    staccato.click();
    expect(
      editor!
        .getScore()
        .tracks[0].notes.slice(0, 3)
        .map((note) => note.extensions?.[PLUGIN_ID]?.data),
    ).toEqual([{ articulations: ['accent'] }, { articulations: ['accent'] }, { articulations: ['accent'] }]);

    // Ornaments toggle on/off.
    const trill = root.querySelector('[data-orn-button="ornament:trill"]') as HTMLButtonElement;
    trill.click();
    expect(editor!.getScore().tracks[0].notes[0].extensions?.[PLUGIN_ID]?.data).toEqual({
      articulations: ['accent'],
      ornament: 'trill',
    });
    expect(scoreEl.querySelectorAll('.ds-orn-ornament')).toHaveLength(3);
    trill.click();
    expect(scoreEl.querySelectorAll('.ds-orn-ornament')).toHaveLength(0);
    const mordent = root.querySelector('[data-orn-button="ornament:mordent"]') as HTMLButtonElement;
    mordent.click();

    // Slur spans the selected range.
    const slur = root.querySelector('[data-orn-button="slur"]') as HTMLButtonElement;
    slur.click();
    expect(editor!.getScore().tracks[0].notes[0].extensions?.[PLUGIN_ID]?.data).toMatchObject({ slurStart: true });
    expect(editor!.getScore().tracks[0].notes[2].extensions?.[PLUGIN_ID]?.data).toMatchObject({ slurEnd: true });
    expect(slur.getAttribute('aria-pressed')).toBe('true');
    expect(scoreEl.querySelector('.ds-orn-slur')).toBeTruthy();

    // Export SVG includes plugin overlay layers.
    expect(editor!.exportSVG()).toContain('ds-orn-articulation');
    expect(editor!.exportSVG({ view: 'jianpu' })).toContain('ds-ornaments-overlay');

    // Switch to jianpu and confirm rendering still works.
    editor!.setView('jianpu');
    expect(scoreEl.querySelector('.ds-view-jianpu')).toBeTruthy();
    expect(scoreEl.querySelectorAll('.ds-orn-articulation')).toHaveLength(3);
    expect(scoreEl.querySelectorAll('.ds-orn-ornament')).toHaveLength(3);
    expect(scoreEl.querySelector('.ds-orn-slur')).toBeTruthy();
    expect(scoreEl.innerHTML).not.toContain('NaN');

    // Toolbar action toggles the panel.
    toolbarButton.click();
    expect(panelContent.hidden).toBe(true);
    toolbarButton.click();
    expect(panelContent.hidden).toBe(false);

    // Clear removes all plugin data for selected notes.
    (root.querySelector('[data-orn-button="clear"]') as HTMLButtonElement).click();
    expect(editor!.getScore().tracks[0].notes.every((note) => note.extensions?.[PLUGIN_ID] === undefined)).toBe(true);
    expect(scoreEl.querySelector('.ds-ornaments-overlay')).toBeNull();

    // Undo restores the cleared marks.
    editor!.undo();
    expect(editor!.getScore().tracks[0].notes[0].extensions?.[PLUGIN_ID]).toBeTruthy();
  });

  it('uses Chinese labels when the editor language is zh', () => {
    const { root } = setup('staff');
    editor!.setLanguage('zh');
    const toolbarButton = root.querySelector(`[data-action="ext:${PLUGIN_ID}:open"]`) as HTMLButtonElement;
    expect(toolbarButton.textContent).toContain('装饰音');
    expect((root.querySelector('[data-orn-button="articulation:staccato"]') as HTMLButtonElement).textContent).toBe(
      '断奏',
    );
  });
});
