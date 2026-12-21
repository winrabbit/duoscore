# @duoscore/io

基于 `@duoscore/core` 的导入导出工具。

```ts
import {
  scoreFromJSON,
  scoreToJSON,
  importJSON,
  exportJSON,
  importMusicXML,
  exportMusicXML,
  exportSVG,
  exportPNG,
  validateScore,
  isScore,
  ScoreFormatError,
  io,
} from '@duoscore/io';
```

## JSON

`scoreFromJSON` / `scoreToJSON` 从 core 转发并提供别名 `importJSON` / `exportJSON`：

```ts
const json = exportJSON(score, true);
const parsed = importJSON(json); // 非法数据抛 ScoreFormatError（带路径）
```

## MusicXML

### `exportMusicXML(score): string`

输出 MusicXML 4.0 `score-partwise`：

- `work/work-title` 与 `identification/creator[type=composer]`；
- 每条轨对应一个 `<part>` 与 `<part-name>`；
- 每个 part 首小节 `<attributes>`：`divisions = 16`（精确表示 32/64 分音符）、由调号推导的 `fifths`、拍号、高音谱号；
- 速度同时写入 `<metronome>` direction 与 `<sound tempo="...">`；
- 音符音高按调号选择升/降拼写，包含 `<duration>`、`<voice>`、`<type>`、`<dot/>`、`<tie>`/`<notations><tied>` 与 `<lyric>`；
- 倚音（`note.grace`）在主音之前输出 `<note><grace/>...`；
- 空小节输出整小节休止。

### `importMusicXML(xml): Score`

依赖运行环境的 `DOMParser`（浏览器与 jsdom；不可用时抛出明确错误）：

- 读取 `part-list` 名称、`divisions`、`key/fifths`（映射为 duoscore 调号偏移）、拍号、`sound@tempo` / `<per-minute>` 速度；
- `<pitch>` 转 MIDI（`(octave + 1) * 12 + step + alter`），`<rest>` 转 `REST`，时值换算为四分音符单位；
- 读取 `<lyric><text>`，`<tie type="start">` 写入 `note.tie`；
- 将 `<grace/>` 倚音附着到后续主音的 `note.grace`；
- 跳过 `<chord/>` 和弦音（v0.1 单声部扁平模型）；
- 返回归一化 `Score`，标题来自 `work-title`/`movement-title`，作曲来自 `creator[type=composer]`。

### 限制

覆盖常见单声部旋律与多 part 乐谱；排版方向、声部、圆滑线、演奏法、反复记号与和弦堆叠在 v0.1 中忽略。

## MIDI

### `exportMIDI(score, options?): Uint8Array`

输出标准 MIDI 文件（格式 1）：

- `MThd` 头：format 1、轨道数、默认 `division = 480`（可用 `options.ticksPerQuarter` 覆盖）；
- 第 0 轨写入曲名、速度（`FF 51`）、拍号（`FF 58`）、调号（`FF 59`）；
- 每条乐谱轨对应一个 `MTrk`，含轨道名、钢琴音色切换与 `noteOn`/`noteOff` 事件，尾部带结束事件；
- 同音高连续连音线音符会合并为一个持续音；
- 末尾休止通过结束事件时间保留；
- `options.playbackTransformers` 可传入插件播放转换器（与 `EditorExtension.playback` / `PlaybackTransformer` 相同结构），将装饰音、演奏法、八度记号、延长记号与震音按实际演奏事件及力度写入 MIDI。

```ts
const bytes = exportMIDI(score); // Uint8Array
const performed = exportMIDI(score, {
  playbackTransformers: [{ id: 'up', transform: (events) => events.map((e) => ({ ...e, pitch: e.pitch + 12 })) }],
});
const blob = new Blob([bytes], { type: 'audio/midi' });
```

### `importMIDI(data): Score`

接受 `ArrayBuffer`、`Uint8Array` 或字节数组，解析 format 0/1 MIDI：

- 读取速度、拍号、调号、轨道名、running status、`noteOn`/`noteOff`（力度 0 视作 note-off），跳过 SysEx/音色/控制器事件；
- ticks 换算为四分音符时值（`delta / division`），空隙补休止，结尾静音按结束事件补齐；重叠和弦降级为单声部顺序音；
- 非法文件（缺少 `MThd`、VLQ 截断、SMPTE 时间精度）会抛出明确错误。

## SVG 与 PNG

### `exportSVG(score, options?): string` / `exportSVGBlob(score, options?): Blob`

通过 `@duoscore/render` 输出独立 SVG，并把主题变量内联到根 `<svg>`：

- 无头可用（Node、SSR、浏览器），不依赖 DOM；
- 选项：`view`（默认 `'staff'`，可选 `'jianpu'`）、`theme`（默认 `'light'`，可选 `'dark'`）、`width`（默认 1000）、`showTitle`、`showLyrics`、`padding`、`watermark`；
- 包含共享渲染器输出的倚音、歌词、标题、水印与元数据。`watermark` 可为字符串或 `{ text, enabled?, opacity?, fontSize?, angle?, color? }`，设置 `enabled: false` 可关闭显示。

```ts
const svg = exportSVG(score, { view: 'jianpu', theme: 'light' });
const blob = exportSVGBlob(score, { view: 'staff' });
```

### `exportPNG(score, options?): Promise<Uint8Array>` / `exportPNGBlob(score, options?): Promise<Blob>`

浏览器端 Canvas 栅格导出（需要 `document`、`Image`、`URL.createObjectURL`）。支持全部 `SVGExportOptions` 并额外支持 `scale`（`0.5–4`，默认 `2`），内联所选主题与背景并编码为 `image/png`。

```ts
const png = await exportPNG(score, { view: 'jianpu', theme: 'light', scale: 2 });
const blob = await exportPNGBlob(score, { view: 'staff', scale: 3 });
```

## PDF

### `exportPDF(score, options?): Promise<Uint8Array>` / `exportPDFBlob(score, options?): Promise<Blob>`

浏览器端 PDF 导出（需要 Canvas）：

- 使用 `@duoscore/render` 按指定视图渲染 SVG（默认 `'staff'` 五线谱，也可 `'jianpu'`），注入主题变量（默认 `'light'`，可 `'dark'`），再高分辨率栅格化到 canvas；
- 按 A4/Letter 页面与边距切分为多页，长谱自动分页；
- 每页编码为 JPEG 并组装成 PDF 1.4（JPEG Image XObject）。
- 选项：`view`、`theme`、`width`（默认 1000）、`scale`（默认 2）、`pageSize`（`'a4' | 'letter'`）、`orientation`（`'portrait' | 'landscape'`）、`margin`（点，默认 36）、`quality`（默认 0.95）、`watermark`。

```ts
const bytes = await exportPDF(score, { view: 'staff', orientation: 'portrait' });
const blob = await exportPDFBlob(score, { view: 'jianpu', theme: 'light' });
```

### `buildImagePdf(pages, options): Uint8Array`

纯字节级 PDF 构建器，供 `exportPDF` 使用，也可用于自定义栅格管线。输入 `{ jpeg, pixelWidth, pixelHeight }[]` 与页面尺寸/边距/背景，返回 PDF 字节，不依赖 DOM。

`PDF_PAGE_SIZES` 提供 A4 与 Letter 的点尺寸。`exportPDF`/`exportPDFBlob` 需要浏览器环境（`document`、`Image`、Canvas、`URL.createObjectURL`），在 Node/jsdom 中会抛出明确错误。

## 聚合对象

```ts
io.importJSON(json);
io.exportJSON(score, true);
io.importMusicXML(xml);
io.exportMusicXML(score);
io.importMIDI(bytes);
io.exportMIDI(score);
io.exportSVG(score, { view: 'jianpu' });
io.exportSVGBlob(score);
await io.exportPNG(score, { view: 'staff', scale: 2 });
await io.exportPNGBlob(score);
await io.exportPDF(score, { view: 'staff' });
await io.exportPDFBlob(score);
```

## 编辑器导出集成

`@duoscore/editor` 依赖 `@duoscore/io`：工具栏提供“导出…”下拉（JSON / MusicXML / MIDI / SVG / PNG / PDF，只读模式下同样可用），并暴露 `exportScore(format)`、`exportJSON()`、`exportMusicXML()`、`exportMIDI()`、`exportSVG()`、`exportPNG()`、`exportPDF()`、`downloadScore(format)`、`downloadSVG()`、`downloadPNG()` 与 `downloadPDF()`。
