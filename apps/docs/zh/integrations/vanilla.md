# 原生 JS / npm 集成

`@duoscore/editor` 输出 ESM + CJS 与 TypeScript 类型，无框架 peer 依赖。

```bash
pnpm add @duoscore/editor @duoscore/core
```

## 最小接入

```html
<div id="score" style="max-width: 960px"></div>

<script type="module">
  import { createEditor } from '@duoscore/editor';
  import { createDemoScore } from '@duoscore/core';

  const editor = createEditor({
    container: document.querySelector('#score'),
    score: createDemoScore(),
    view: 'jianpu',
    lang: 'auto',
    theme: 'auto',
  });

  editor.on('change', (score) => localStorage.setItem('my-score', JSON.stringify(score)));
  editor.on('selectionChange', (selection) => console.log('选区变化', selection));

  editor.setLoopRange(0, 4);
  editor.play();
</script>
```

## 加载与导出

```ts
import { scoreFromJSON, scoreToJSON } from '@duoscore/core';

const saved = localStorage.getItem('my-score');
if (saved) editor.loadScore(scoreFromJSON(saved));

// 下载 JSON
const json = scoreToJSON(editor.getScore(), true);
const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
const a = Object.assign(document.createElement('a'), { href: url, download: 'score.json' });
a.click();
URL.revokeObjectURL(url);
```

## 只读展示

```ts
createEditor({ container, score, readonly: true, theme: 'auto' });
```

只读模式隐藏编辑控件（调号、拍号、速度、时值、歌词、撤销等），保留播放栏、视图切换、语言/主题切换、点击跳转与拖选循环。

## 多个实例

每个实例互相独立；普通模式每个文档只注入一次样式，`shadow: true` 则各实例隔离在 Shadow DOM 中。移除组件时调用 `editor.destroy()`。

## 事件与清理

`editor.on(event, handler)` 返回取消订阅函数；`destroy()` 会清理全部监听、观察器与 DOM。完整方法/事件列表见[编辑器 API](../api/editor)。

## 打包器

core / render / player / editor / io 均输出可 tree-shake 的 ESM（`sideEffects: false`），Vite、webpack、Rollup 开箱即用。
