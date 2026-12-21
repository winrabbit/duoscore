# @duoscore/render

简谱与五线谱双视图的纯函数排版与 SVG 渲染，无 DOM / 框架依赖，可用于浏览器与 SSR。

```ts
import { render, renderScore, renderWithLayout } from '@duoscore/render';

const jianpuSvg: string = render(score, 'jianpu');
const staffSvg = render(score, 'staff', { width: 720, showLyrics: false });
const same = render(score, { view: 'jianpu', width: 720 });
const svg = renderScore(score, { view: 'jianpu', width: 960 });
const { result, notes, measures } = renderWithLayout(score, { view: 'staff', width: 960 });
```

| 函数                                                             | 返回                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| `render(score, viewOrOptions?, options?)`                        | SVG 字符串                                                            |
| `renderScore(score, options?)`                                   | SVG 字符串                                                            |
| `renderWithLayout(score, options?)`                              | `{ result: RenderedScore, notes: NoteBox[], measures: MeasureBox[] }` |
| `renderToResult(score, options?)`                                | `RenderedScore`                                                       |
| `layoutJianpu(score, options?)` / `layoutStaff(score, options?)` | `RenderLayout`                                                        |
| `renderJianpu(score, options?)` / `renderStaff(score, options?)` | `RenderedScore`                                                       |

## RenderOptions

| 选项           | 类型                  | 默认       | 说明                                          |
| -------------- | --------------------- | ---------- | --------------------------------------------- |
| `view`         | `'jianpu' \| 'staff'` | `'jianpu'` | 视图                                          |
| `width`        | `number`              | `900`      | 排版宽度（px），SVG 自适应缩放                |
| `showLyrics`   | `boolean`             | `true`     | 是否渲染歌词（有歌词时行高增大）              |
| `showTitle`    | `boolean`             | `true`     | 是否显示 `score.title`                        |
| `hideHeader`   | `boolean`             | `false`    | 隐藏 `1=X`、拍号、速度信息行                  |
| `cursor`       | `number \| null`      | `null`     | 输入光标位置 `0..notes.length`                |
| `activeNote`   | `number \| null`      | `null`     | 当前音符添加 `is-active`                      |
| `selection`    | `Selection \| null`   | `null`     | 第 0 轨 `[start, end)` 音符添加 `is-selected` |
| `playingIndex` | `number \| null`      | `null`     | 播放音符添加 `is-playing`                     |
| `padding`      | `number`              | `28`       | 左右页边距                                    |
| `className`    | `string`              | —          | 根 `<svg>` 额外类名                           |
| `extensions`   | `RenderExtension[]`   | —          | 追加在核心记谱之后的 SVG 叠加层渲染器         |

`RenderedScore` 为 `{ svg, width, height, view }`。`RenderExtension` 会收到 `{ score, view, width, height, notes, measures, options, extension }`（`extension` 为 `score.extensions[extension.id]`），返回的 SVG 会包裹在 `.ds-extension-layer[data-extension]` 中；单个扩展抛错会被隔离。详见[扩展机制](../guide/extensions)。

## 简谱视图

- 印刷谱样式头部：大号调号字母（`1=C`）、上下叠排的分数拍号、右上角作曲、弱化速度标记；`showTitle` 开启时在顶部显示标题。
- 音级数字 `1–7` 与休止符 `0`（灰色）；调外变化音显示 `#`/`b`；
- 二分及更长音符使用增时线：二分 `X -`、附点二分 `X - -`、全音符 `X - - -`（`getExtensionDashes(duration)`），版面宽度与点击区域同时包含增时线；
- 高低八度点（上下各最多 3 个），以及短于二分的附点值时值右侧附点（如附点四分 `2.`）；
- 减时线由 `getDurationDisplay` 推导：八分 1 条、十六分 2 条、三十二分 3 条、六十四分 4 条；同一拍组内连续的短音符连接为连续线条；`6/8`、`3/8` 按附点四分音符拍分组；
- 选区以每行连续色带绘制，覆盖所选音符及其增时线；音符分组同时保留 `is-selected` 类名；
- 连音线曲线与跨行续接标记；
- 自动推导小节线与结束双纵线；按宽度自动折行，整行比例拉伸，末行单小节限制拉伸幅度；
- 每个音符是 `<g class="ds-note-group" data-note-index="i" data-measure-index="m" data-beat="b">`，内部包含：
  - `.ds-note-bg`（由 `is-selected` / `is-active` / `is-playing` 控制高亮）；
  - `.ds-digit`、`.ds-dot`、`.ds-octave-dot`、`.ds-accidental`、`.ds-lyric`；
  - `.ds-note-hit` 透明命中矩形。

## 五线谱视图

- 与简谱一致的印刷谱头部（大号 `1=X` 调号字母、上下叠排的分数拍号、右上角作曲、弱化速度标记）与每行连续选区色带；
- 五线谱系统、高音谱号字形、调号升降号、拍号、小节线与结束双纵线；
- 实心/空心符头、自动上下符干、加线、调外临时升降号、单符尾与短音符连梁；
- 全休止、二分休止与短休止符；附点、连音线与歌词；
- 与简谱一致的 `data-note-index` / `ds-note-group` 高亮约定，切换视图不改变光标与选区下标。

## 样式与主题

根元素为 `<svg class="ds-svg" ...>`，内嵌 `<style>`：

- `--_ds-*` 内部变量解析优先级：宿主 `--duoscore-*` → 编辑器提供的 `--ds-theme-*` → 内置明暗回退；
- 独立 SVG 带 `prefers-color-scheme: dark` 回退；
- `.ds-note-bg` 的透明度/颜色由 `.is-selected`、`.is-active`、`.is-playing` 控制。

导出项：`LIGHT_TOKENS`、`DARK_TOKENS`、`DUOSCORE_THEME_CSS`、`themeFallbackCss(selectorPrefix = '.ds-root')`、`tokensToCss`、`escapeXml`、`estimateTextWidth`、`DEFAULT_WIDTH`、`DEFAULT_PADDING`、`FONT_STACK`、`MUSIC_FONT_STACK`。

## 导出

输出是独立 SVG 字符串，可直接下载或栅格化为 PNG：

```ts
const svg = render(editor.getScore(), 'jianpu', { width: 1200 });
const blob = new Blob([svg], { type: 'image/svg+xml' });
const img = new Image();
img.src = URL.createObjectURL(blob);
img.onload = () => {
  const canvas = document.createElement('canvas');
  canvas.width = img.width * 2;
  canvas.height = img.height * 2;
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((png) => {
    /* 下载 png */
  }, 'image/png');
};
```

打印时可将 SVG 注入新窗口或打印样式表；SVG 自带背景矩形与当前主题变量。
