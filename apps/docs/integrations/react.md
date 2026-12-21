# React integration

Use either the published `@duoscore/react` binding or mount `@duoscore/editor` yourself with a ref.

## Option 1 — `@duoscore/react` (recommended)

```bash
pnpm add @duoscore/react @duoscore/core @duoscore/editor react react-dom
```

```tsx
import { useRef } from 'react';
import { DuoScore, type DuoScoreHandle } from '@duoscore/react';
import { createDemoScore } from '@duoscore/core';

export function ScorePanel() {
  const editorRef = useRef<DuoScoreHandle>(null);
  return (
    <>
      <DuoScore
        ref={editorRef}
        score={createDemoScore()}
        view="jianpu"
        lang="auto"
        theme="auto"
        onChange={(score) => localStorage.setItem('score', JSON.stringify(score))}
      />
      <button onClick={() => editorRef.current?.play()}>Play</button>
      <button onClick={() => editorRef.current?.setLoopRange(8, 16)}>Loop bars 3–4</button>
    </>
  );
}
```

That is about 20 lines and covers mounting, persistence and imperative control. The component is client-only (`createEditor` needs the DOM); in Next.js import it from a client component (`'use client'`).

### Props

| Prop                                      | Type                                     | Description                                                               |
| ----------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| `score`                                   | `Score \| string \| unknown`             | Loaded when changed and not equal to the last score emitted by the editor |
| `view`                                    | `'auto' \| 'jianpu' \| 'staff'`          | Synced via `setViewSetting`                                               |
| `inputMethod`                             | `'auto' \| 'jianpu' \| 'staff'`          | Synced via `setInputMethod` (`auto` follows the view)                     |
| `inputSound`                              | `boolean`                                | Note-input preview sound (default `true`)                                 |
| `performExtensions`                       | `boolean`                                | Apply plugin playback markings during playback (default `true`)           |
| `zoom`                                    | `number` (`0.5`–`2`)                     | Score zoom factor (`1` = 100%); synced via `setZoom`                      |
| `lang`                                    | `'auto' \| 'en' \| 'zh'`                 | Synced via `setLanguage`                                                  |
| `theme`                                   | `'auto' \| 'light' \| 'dark'`            | Synced via `setTheme`                                                     |
| `readonly`                                | `boolean`                                | Synced via `setReadonly`                                                  |
| `shadow`                                  | `boolean`                                | Mount inside Shadow DOM                                                   |
| `width`                                   | `number`                                 | Fallback layout width                                                     |
| `rate`                                    | `number`                                 | Playback rate                                                             |
| `autofocus`                               | `boolean`                                | Focus on mount                                                            |
| `followPlayback`                          | `boolean`                                | Auto-scroll to the playing note (default `true`)                          |
| `importEnabled` / `exportEnabled`         | `boolean`                                | Show/enable import / export controls                                      |
| `themeEnabled` / `languageEnabled`        | `boolean`                                | Enable theme/language switching; false follows system/browser defaults    |
| `watermark` / `watermarkEnabled`          | `WatermarkSetting` / `boolean`           | Optional watermark and its visibility                                     |
| `catalogs`                                | `TranslationCatalog`                     | Extra language catalogues                                                 |
| `className` / `style`                     | wrapper div props                        | Layout styling                                                            |
| `onChange`                                | `(score: Score) => void`                 | Score edits                                                               |
| `onSelectionChange`                       | `(selection: Selection \| null) => void` | Loop selection changes                                                    |
| `onPlayStateChange`                       | `(playing: boolean) => void`             | Transport state                                                           |
| `onPlay` / `onPause` / `onStop` / `onEnd` | `() => void`                             | Transport events                                                          |
| `onThemeChange` / `onLanguageChange`      | callbacks                                | Preference changes                                                        |
| `onEditorReady`                           | `(editor: DuoScoreEditor) => void`       | Access the raw editor instance                                            |

### Imperative handle (`DuoScoreHandle`)

`editor`, `getScore()`, `loadScore()`, `importFile()`, `play(fromNoteIndex?)`, `pause()`, `stop()`, `setLoopRange(start, end)`, `clearLoop()`, `getLoop()`, `getSelection()`, `setSelection(sel)`, `clearSelection()`, `setView()`, `setInputMethod()`, `getInputMethod()`, `getInputMethodSetting()`, `setInputSound()`, `isInputSoundEnabled()`, `setPerformExtensions()`, `isPerformExtensionsEnabled()`, `setZoom()`, `getZoom()`, `getZoomPercent()`, `setLanguage()`, `setTheme()`, `setReadonly()`, `undo()`, `redo()`, `getLanguage()`, `getTheme()`, `exportSVG()`, `exportPNG()`, `exportPDF()`, `downloadSVG()`, `downloadPNG()`, `downloadPDF()`, `setWatermark()`, `setWatermarkEnabled()`, `setImportEnabled()`, `setExportEnabled()`, `setThemeEnabled()`, `setLanguageEnabled()`, `setFollowPlayback()`, `scrollToNote()`, `setExternalPlayhead()`, `attachAudioElement()`, `detachAudioElement()`.

## Option 2 — direct `createEditor` in `useEffect`

```tsx
import { useEffect, useRef } from 'react';
import { createEditor } from '@duoscore/editor';

export function Score({ score }: { score: unknown }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const editor = createEditor({ container: host.current, score, lang: 'auto', theme: 'auto' });
    return () => editor.destroy();
  }, []);
  return <div ref={host} />;
}
```

Remember to call `editor.destroy()` on unmount and avoid putting `score` in the mount effect dependency array (use `editor.loadScore(score)` in a separate effect instead).
