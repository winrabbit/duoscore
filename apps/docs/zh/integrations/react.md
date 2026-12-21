# React 集成

可使用官方 `@duoscore/react` 绑定，或在 `useEffect` 中直接挂载 `@duoscore/editor`。

## 方案一：`@duoscore/react`（推荐）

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
      <button onClick={() => editorRef.current?.play()}>播放</button>
      <button onClick={() => editorRef.current?.setLoopRange(8, 16)}>循环第 3–4 小节</button>
    </>
  );
}
```

约 20 行即可完成挂载、持久化与命令式控制。组件仅在客户端创建编辑器；Next.js 中请放在 `'use client'` 组件内。

### Props

| Prop                                                                                                                                      | 类型                               | 说明                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------ |
| `score`                                                                                                                                   | `Score \| string \| unknown`       | 变化且不等于编辑器最近一次输出的乐谱时自动 `loadScore` |
| `view`                                                                                                                                    | `'auto' \| 'jianpu' \| 'staff'`    | 同步 `setViewSetting`                                  |
| `inputMethod`                                                                                                                             | `'auto' \| 'jianpu' \| 'staff'`    | 同步 `setInputMethod`（`auto` 跟随视图）               |
| `inputSound`                                                                                                                              | `boolean`                          | 输入音符提示音（默认 `true`）                          |
| `performExtensions`                                                                                                                       | `boolean`                          | 播放时应用插件演奏记号（默认 `true`）                  |
| `zoom`                                                                                                                                    | `number`（`0.5`–`2`）              | 曲谱缩放倍数（`1` = 100%），同步 `setZoom`             |
| `lang`                                                                                                                                    | `'auto' \| 'en' \| 'zh'`           | 同步 `setLanguage`                                     |
| `theme`                                                                                                                                   | `'auto' \| 'light' \| 'dark'`      | 同步 `setTheme`                                        |
| `readonly`                                                                                                                                | `boolean`                          | 同步 `setReadonly`                                     |
| `shadow`                                                                                                                                  | `boolean`                          | Shadow DOM 挂载                                        |
| `width` / `rate` / `autofocus`                                                                                                            | 基础配置                           | —                                                      |
| `followPlayback` / `importEnabled` / `exportEnabled`                                                                                      | `boolean`                          | 自动滚动、导入/导出开关                                |
| `themeEnabled` / `languageEnabled`                                                                                                        | `boolean`                          | 明暗/语言切换开关；关闭时跟随系统/浏览器默认           |
| `watermark` / `watermarkEnabled`                                                                                                          | `WatermarkSetting` / `boolean`     | 可选水印与显示开关                                     |
| `catalogs`                                                                                                                                | `TranslationCatalog`               | 额外语言包                                             |
| `className` / `style`                                                                                                                     | 外层 div 样式                      | —                                                      |
| `onChange` / `onSelectionChange` / `onPlayStateChange` / `onPlay` / `onPause` / `onStop` / `onEnd` / `onThemeChange` / `onLanguageChange` | 回调                               | 对应编辑器事件                                         |
| `onEditorReady`                                                                                                                           | `(editor: DuoScoreEditor) => void` | 获取原始编辑器实例                                     |

### ref 句柄（`DuoScoreHandle`）

`editor`、`getScore()`、`loadScore()`、`importFile()`、`play(fromNoteIndex?)`、`pause()`、`stop()`、`setLoopRange(start, end)`、`clearLoop()`、`getLoop()`、`getSelection()`、`setSelection(sel)`、`clearSelection()`、`setView()`、`setInputMethod()`、`getInputMethod()`、`getInputMethodSetting()`、`setInputSound()`、`isInputSoundEnabled()`、`setPerformExtensions()`、`isPerformExtensionsEnabled()`、`setZoom()`、`getZoom()`、`getZoomPercent()`、`setLanguage()`、`setTheme()`、`setReadonly()`、`undo()`、`redo()`、`getLanguage()`、`getTheme()`、`exportSVG()`、`exportPNG()`、`exportPDF()`、`downloadSVG()`、`downloadPNG()`、`downloadPDF()`、`setWatermark()`、`setWatermarkEnabled()`、`setImportEnabled()`、`setExportEnabled()`、`setThemeEnabled()`、`setLanguageEnabled()`、`setFollowPlayback()`、`scrollToNote()`、`setExternalPlayhead()`、`attachAudioElement()`、`detachAudioElement()`。

## 方案二：在 `useEffect` 中直接调用 `createEditor`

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

卸载时必须调用 `editor.destroy()`；不要把 `score` 放进挂载 effect 依赖，应另写 effect 调用 `editor.loadScore(score)`。
