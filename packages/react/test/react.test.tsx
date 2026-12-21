import { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyScore, createNote } from '@duoscore/core';
import { DuoScore, type DuoScoreHandle } from '../src';

// React act environment flag for tests
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('DuoScore React binding', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('mounts, exposes a ref API and emits change callback', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const handle = createRef<DuoScoreHandle>();
    const onChange = vi.fn();
    const onEditorReady = vi.fn();

    await act(async () => {
      root.render(
        <DuoScore
          ref={handle}
          score={createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] })}
          view="jianpu"
          lang="en"
          theme="light"
          onChange={onChange}
          onEditorReady={onEditorReady}
        />,
      );
    });

    expect(container.querySelector('.ds-root')).toBeTruthy();
    expect(handle.current?.editor).toBeTruthy();
    expect(handle.current?.getScore()?.tracks[0].notes[0].pitch).toBe(60);
    expect(onEditorReady).toHaveBeenCalledTimes(1);

    await act(async () => {
      handle.current?.loadScore(
        createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(62, 1), createNote(64, 1)] }] }),
      );
    });
    expect(handle.current?.getScore()?.tracks[0].notes).toHaveLength(2);
  });

  it('supports watermark props and toggling through the handle', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const handle = createRef<DuoScoreHandle>();
    await act(async () => {
      root.render(
        <DuoScore
          ref={handle}
          score={createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] })}
          watermark="Internal Draft"
        />,
      );
    });
    expect(container.querySelector('.ds-watermark')).toBeTruthy();
    expect(handle.current?.isWatermarkEnabled()).toBe(true);
    await act(async () => {
      handle.current?.setWatermarkEnabled(false);
    });
    expect(container.querySelector('.ds-watermark')).toBeNull();
    await act(async () => {
      handle.current?.setWatermark({ text: 'Confidential', enabled: true });
    });
    expect(container.querySelector('.ds-watermark')).toBeTruthy();
    expect(handle.current?.getWatermark()).toMatchObject({ text: 'Confidential', enabled: true });
  });

  it('syncs zoom prop and handle methods', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const handle = createRef<DuoScoreHandle>();
    await act(async () => {
      root.render(
        <DuoScore
          ref={handle}
          score={createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] })}
          zoom={1.5}
        />,
      );
    });
    expect(handle.current?.getZoom()).toBe(1.5);
    expect(handle.current?.getZoomPercent()).toBe(150);
    await act(async () => {
      handle.current?.setZoom(0.75);
    });
    expect(handle.current?.getZoom()).toBe(0.75);
    expect(container.querySelector('.ds-root')?.getAttribute('data-zoom')).toBe('75');
  });

  it('syncs view and loop API', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const handle = createRef<DuoScoreHandle>();
    await act(async () => {
      root.render(
        <DuoScore
          ref={handle}
          score={createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1), createNote(62, 1)] }] })}
        />,
      );
    });
    await act(async () => {
      handle.current?.setLoopRange(0, 2);
      handle.current?.setView('staff');
    });
    expect(handle.current?.getLoop()).toEqual({ start: 0, end: 2 });
    expect(container.querySelector('.ds-notehead')).toBeTruthy();
  });
});
