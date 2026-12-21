# Web Component 与 CDN 集成

最快路径：一条脚本标签 + 一个自定义元素，无需构建工具。

## 1. 引入脚本

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
```

产物加载后自动注册 `<duoscore-editor>` 并暴露全局 `DuoScore`。unpkg 同样可用：`https://unpkg.com/@duoscore/embed@latest/dist/duoscore.min.js`。

## 2. 放置元素

```html
<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>
```

也可以不用 `src`，由 JS 加载：

```html
<duoscore-editor id="editor" view="jianpu" lang="auto" theme="auto"></duoscore-editor>
<script>
  const el = document.getElementById('editor');
  el.loadScore({
    key: 0,
    timeSignature: [4, 4],
    tempo: 100,
    tracks: [
      {
        name: 'Melody',
        notes: [
          { pitch: 60, duration: 1, lyric: 'Do' },
          { pitch: 62, duration: 1, lyric: 'Re' },
        ],
      },
    ],
  });
</script>
```

## 3. JavaScript 控制

```js
const el = document.querySelector('duoscore-editor');
el.play();
el.pause();
el.stop();
el.setLoopRange(8, 16); // 音符下标 [8, 16)
el.play();

const score = el.getScore();
el.loadScore(score);

el.addEventListener('change', (event) => save(event.detail.score));
el.addEventListener('selectionChange', (event) => console.log(event.detail.selection));
el.addEventListener('playhead', (event) => console.log(event.detail.noteIndex));
```

完整方法与事件见 [@duoscore/embed API](../api/embed)。

## 属性

`view`、`input-method`、`input-sound`、`perform-extensions`、`zoom`、`lang`、`theme`、`readonly`、`src`、`rate`、`width`、`shadow`、`autofocus`、`watermark`、`watermark-enabled`、`import-enabled`、`export-enabled`、`theme-enabled`、`language-enabled`。除 `shadow` 仅连接时读取外，其余属性变化都会实时更新编辑器。`input-method` 可取 `auto`（跟随视图）、`jianpu`（1–7）或 `staff`（C D E F G A B）；`input-sound="false"` 可关闭输入音符提示音；`perform-extensions="false"` 可在播放时忽略插件演奏记号；`zoom` 取值 `0.5`–`2`（`1` = 100%）。

## 样式隔离与品牌色

默认挂载在开放 Shadow DOM 中，宿主样式不会破坏编辑器，编辑器样式也不会外泄。在元素或祖先上覆盖 token：

```css
duoscore-editor {
  display: block;
  max-width: 960px;
  border-radius: 16px;
  --duoscore-accent: #2563eb;
  --duoscore-accent-hover: #1d4ed8;
  --duoscore-accent-soft: #dbeafe;
  --duoscore-accent-contrast: #ffffff;
  --duoscore-selection: #bfdbfe;
  --duoscore-playhead: #f59e0b;
  --duoscore-playhead-soft: #fef3c7;
}
```

### `shadow="false"` 回退

```html
<duoscore-editor shadow="false"></duoscore-editor>
```

该模式下编辑器直接向元素追加带 `.ds-` 前缀的 DOM，向 `document.head` 注入一次命名空间样式，元素 API 完全一致。

## 偏好与体积

- `lang="auto"` / `theme="auto"` 依次读取 `localStorage`（`duoscore.lang` / `duoscore.theme`）、浏览器语言与 `prefers-color-scheme`；`view="auto"` 与 `input-method="auto"` 会读取 `duoscore.view` / `duoscore.inputMethod` 已存偏好，输入法默认跟随当前视图；
- 产物仅限浏览器，需在客户端加载；
- 压缩后的 IIFE 自包含全部运行时代码，无外部请求，gzip 体积远低于 150KB 目标。

## 自托管

将 `node_modules/@duoscore/embed/dist/duoscore.min.js` 复制到静态资源目录并本地引用，适用于 CSP 受限或离线环境。
