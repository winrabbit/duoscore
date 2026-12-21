# DuoScore

**一份乐谱，两种记谱。** 源码可用（source-available）TypeScript 乐谱编辑器：原生支持**简谱**与**五线谱**双视图，共享同一份数据模型，提供键盘优先编辑（含倚音与升号变音记号）、基于音频时钟的精准播放与外部音源同步、框选段落循环跟练、六种格式导入导出、水印、只读模式，以及一条脚本即可嵌入的 Web Component。

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc) [![NO CLAUDE](https://img.shields.io/badge/NO-CLAUDE-b91c1c)](https://github.com/the-shop/mitnc) [![npm](https://img.shields.io/npm/v/@duoscore/editor?label=npm)](https://www.npmjs.com/package/@duoscore/editor)

**在线试用：** [duoscore.codists.space](https://duoscore.codists.space) · **npm：** [`@duoscore/editor`](https://www.npmjs.com/package/@duoscore/editor) · **GitHub：** [winrabbit/duoscore](https://github.com/winrabbit/duoscore)

[![DuoScore 编辑器截图 —— 简谱视图中的《弥渡山歌》与倚音、工具栏控件](./docs/assets/editor-demo.png)](https://duoscore.codists.space)

[English](./README.md) · [文档站源码](./apps/docs) · [落地页与在线 Demo 源码](./apps/landing) · [npm 组织](https://www.npmjs.com/org/duoscore)

## 为什么选择 DuoScore？

- **单一数据模型**：简谱与五线谱是同一个 `Score` 的两种纯 SVG 视图，共用印刷谱头部、标题/作者、连续选区色带与视图偏好记忆；移调、光标同步与循环播放只实现一次。
- **零漂移播放与外部同步**：音符按 `AudioContext.currentTime` 提前 200ms 调度，高亮光标读取同一时钟；可用 `attachAudioElement()` 绑定 `<audio>` / `<video>`，或用 `setExternalPlayhead()` 由任意外部乐器时钟驱动播放，并自动滚动跟随当前音符。
- **框选循环练习**：在音符上拖动或双击小节即可循环一句难点，连音线整体纳入，支持非连续多选与 0.5×–2× 变速。
- **简谱 / 五线谱双输入法**：**简谱输入法**按当前调号使用 1–7 音级；**五线谱输入法**使用音名 `C D E F G A B`（C4 = 60）。工具栏**输入法**下拉（或 `inputMethod` API）默认自动跟随当前视图，也可手动覆盖并记住选择。两者均支持休止、附点、连音线、八度、时值、带 1–7 音级下拉的倚音、`#` 升号（♯ 变音记号）、歌曲名称/作者行内编辑、逐音符歌词、Shift/Ctrl 多选复制粘贴与完整撤销/重做。输入音符默认播放短提示音，可通过工具栏**音效 / Sound**按钮关闭（`inputSound: false`）。工具栏**缩放**控制可将曲谱在 50%–200% 间缩放（含 −/+ 按钮与 Ctrl/⌘ +/−/0 快捷键）并记住选择。
- **六种格式导入导出**：工具栏或 `importFile()` 可导入 JSON、MusicXML、MIDI；编辑器、Web Component 与 React ref 可导出 JSON、MusicXML、MIDI、SVG、PNG、PDF（支持水印）。
- **随处嵌入，API 可控**：复制 `dist` CDN 单文件接入 Shadow DOM 隔离的 `<duoscore-editor>`，或通过 npm 在 React / Vue / 原生 JS 中使用，亦提供 iframe `postMessage` 桥接。导入导出、明暗模式/语言、水印与只读模式均可通过属性或运行时 API 开关；关闭明暗或语言开关后自动跟随系统配色与浏览器语言。
- **默认双语与明暗主题**：内置中英文案，自动检测浏览器语言并记忆；明暗主题由 CSS 变量驱动，可覆盖品牌色。
- **Open-core 扩展 API 与插件市场**：`Score.extensions` / `Track.extensions` / `Note.extensions` 按命名空间保留带版本号的 JSON 扩展数据；提供渲染叠加层钩子（`RenderExtension`、小节盒）、编辑器扩展（`EditorExtension` 工具栏动作、面板、样式、可撤销乐谱更新）与播放转换钩子（`playback(events, context)`）。已安装插件的记号会在播放时自动生效——演奏法（断奏/保持音/重音/强重音）、装饰音（颤音/波音/回音，按当前调号与临时变音选择辅助音）、连音线连奏、八度记号（`8va`/`8vb`/`15ma`/`15mb`）、延长记号与震音——MIDI 导出同步应用演奏转换；可通过 `performExtensions: false`、`setPerformExtensions()` 或工具栏**插件演奏**开关切换。插件通过 `@duoscore/plugins` 运行时安装（manifest 校验、注册表加载、SHA-256 校验、版本兼容检查），官方[插件市场](https://duoscore.codists.space/marketplace/)提供装饰音、音高与时值类插件。商业 Studio 能力可作为独立协议包发布，详见[扩展机制与 `Score.extensions`](./apps/docs/zh/guide/extensions.md)。

## 快速开始

### npm

```bash
pnpm add @duoscore/editor @duoscore/core
```

```ts
import { createEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const editor = createEditor({
  container: document.querySelector('#score')!,
  score: createDemoScore(),
  view: 'auto', // 'staff' | 'jianpu' | 'auto'（记住上次选择）
  inputMethod: 'auto', // 'auto' 跟随视图 | 'jianpu'（1–7）| 'staff'（C D E F G A B）
  inputSound: true, // 输入音符或改变音高时播放短提示音
  performExtensions: true, // 播放时应用插件演奏记号（装饰音、八度、延长、震音）
  zoom: 1, // 曲谱缩放 0.5–2（1 = 100%）；工具栏操作会写入 duoscore.zoom
  lang: 'auto', // auto | en | zh
  theme: 'auto', // auto | light | dark
  importEnabled: true,
  exportEnabled: true,
  themeEnabled: true, // false：始终跟随系统明暗模式
  languageEnabled: true, // false：始终跟随浏览器/系统语言
});

editor.on('change', (score) => localStorage.setItem('score', JSON.stringify(score)));
editor.setLoopRange(8, 16);
editor.attachAudioElement(audioEl); // 可选：跟随外部音频时钟
editor.play();
```

工具栏导入导出与自动化 API：`await editor.importFile(file)` 支持 `.json` / `.musicxml` / `.xml` / `.mid` / `.midi`；`editor.downloadScore('svg' | 'png' | 'pdf' | 'musicxml' | 'midi' | 'json')` 触发浏览器下载并携带当前水印；运行时开关包括 `setImportEnabled()`、`setExportEnabled()`、`setThemeEnabled()`、`setLanguageEnabled()`、`setPerformExtensions()`、`setReadonly()`、`setWatermarkEnabled()` 与 `setFollowPlayback()`；无头导出可通过 `exportMIDI(score, { playbackTransformers })` 应用同样的演奏转换。

### 一条脚本标签（CDN / Web Component）

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>

<duoscore-editor view="auto" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>
```

```js
const el = document.querySelector('duoscore-editor');
el.setLoopRange(8, 16);
el.play();
el.addEventListener('change', (e) => save(e.detail.score));
el.addEventListener('selectionChange', (e) => console.log(e.detail.selection));
```

元素属性包括 `view`、`input-method`、`input-sound`、`perform-extensions`、`zoom`、`lang`、`theme`、`readonly`、`import-enabled`、`export-enabled`、`theme-enabled`、`language-enabled`、`watermark` 与 `watermark-enabled`；方法镜像编辑器 API（`importFile`、`exportSVG`、`exportPNG`、`exportPDF`、`setWatermark`、`setPerformExtensions`、`setZoom`、`setExternalPlayhead`、`attachAudioElement` 等）。

### React

```tsx
import { DuoScore } from '@duoscore/react';
import { createDemoScore } from '@duoscore/core';

<DuoScore
  score={createDemoScore()}
  view="auto"
  lang="auto"
  theme="auto"
  importEnabled
  exportEnabled
  themeEnabled
  languageEnabled
/>;
```

Vue、原生 JS、Web Component 与 iframe 接入示例见[文档](./apps/docs)。

## AI Agent 使用指南

AI coding agent 可以无头使用 DuoScore，也可以驱动真实浏览器编辑器。仓库级指令见 [`AGENTS.md`](./AGENTS.md)，完整指南见[文档：AI Agent](./apps/docs/zh/guide/ai-agents.md)（[English](./apps/docs/guide/ai-agents.md)）。

- **无头数据与 SVG**：使用 `@duoscore/core`（`createEmptyScore`、`createNote`、`validateScore`、`transposeScore`）、`@duoscore/render`（`render`）与 `@duoscore/io`（`exportJSON`、`exportMusicXML`、`exportMIDI`、`exportSVG`；PNG/PDF 需要浏览器 Canvas），数据、SVG、MusicXML 与 MIDI 均无需浏览器。
- **交互式编辑器**：挂载 `createEditor` 或 `<duoscore-editor>`，通过 `loadScore` / `setTitle` / `importFile` / `setLoopRange` / `setView` 修改，通过 `getScore()` 或 `change` 事件读取状态。`Score` JSON 是唯一数据源——不要解析渲染后的 SVG 或手改 `.ds-*` DOM 来改音符。
- **确定性自动化**：显式传入 `view` / `inputMethod` / `lang` / `theme`，等待 `.ds-root` 出现，使用稳定选择器 `.ds-toolbar`、`.ds-score`、`[data-action="..."]`、`[data-note-index]`；Playwright 的 CSS 选择器可穿透 open Shadow DOM。工具栏钩子包含 `input-method`、`sharp`、`grace`、`grace-degree`、`import`、`import-file`、`export`、`watermark` 等。五线谱输入法（`inputMethod: 'staff'`）输入 `C D E F G A B`（单独 `G` 输入 G 音，`Shift+G` 切换倚音）；简谱输入法输入 `1`–`7`，`G` 切换倚音。
- **数据单位与特性**：`pitch` 为 MIDI 音高（`60 = C4`，休止符 `-1`），`duration` 以四分音符为 `1`，`key` 为相对 C 的半音偏移（`0 = 1=C`）；小节线由时值推导。可选 `note.grace = { pitch }` 表示倚音；变音记号由音高与调号推导（`#4` 即音级 4 升高半音）。可通过 `setImportEnabled`、`setExportEnabled`、`setThemeEnabled`、`setLanguageEnabled`、`setPerformExtensions`、`setZoom`、`setReadonly`、`setWatermark` 与 `setFollowPlayback` 开关对应功能。

可以把下面这段提示词直接交给 AI Agent：

```text
Read AGENTS.md first. Use @duoscore/core for score data, @duoscore/io for JSON/MusicXML/MIDI/SVG/PNG/PDF, and @duoscore/editor or <duoscore-editor> for the UI. Treat Score JSON as the source of truth; do not scrape or edit rendered SVG/DOM. Prefer loadScore/getScore/importFile/export* APIs over synthetic clicks, set view/lang/theme explicitly, and verify state with getScore() or the change event.
```

## 包结构

| 包                                                          | 职责                                                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| [`@duoscore/core`](./packages/core)                         | 数据模型、Command、撤销重做、时值、音高/调号映射、选区、JSON 校验、示例谱 |
| [`@duoscore/render`](./packages/render)                     | 简谱/五线谱纯函数 SVG 渲染、印刷谱头部、倚音、选区色带、水印与主题 token  |
| [`@duoscore/player`](./packages/player)                     | AudioContext 预调度、循环/变速、默认合成音、可注入音源                    |
| [`@duoscore/editor`](./packages/editor)                     | 框架无关编辑器、工具栏、导入导出、水印、只读、外部同步、i18n/主题开关     |
| [`@duoscore/io`](./packages/io)                             | JSON、MusicXML、MIDI、SVG、PNG 与 PDF 导入导出                            |
| [`@duoscore/plugins`](./packages/plugins)                   | 插件 manifest 校验、注册表加载、SHA-256 校验与运行时插件管理器            |
| [`@duoscore/plugin-ornaments`](./packages/plugin-ornaments) | 官方插件：装饰音、演奏法与连音线（五线谱 + 简谱，支持播放演奏）           |
| [`@duoscore/plugin-pitch`](./packages/plugin-pitch)         | 官方插件：变音记号、八度记号/播放移调与显式音高拼写                       |
| [`@duoscore/plugin-duration`](./packages/plugin-duration)   | 官方插件：复附点、延长记号/震音播放与延音线控制                           |
| [`@duoscore/embed`](./packages/embed)                       | `<duoscore-editor>` Web Component、`attachIframeBridge`、IIFE 单文件      |
| [`@duoscore/react`](./packages/react)                       | React 绑定组件与 ref API                                                  |

所有包输出 ESM + CJS + `.d.ts`，支持 tree-shaking，全部采用 [MIT + NO CLAUDE（MITNC-1.0）协议](https://github.com/the-shop/mitnc) 源码可用发布。

## 仓库结构

```text
packages/
  core/     render/    player/    editor/    io/    embed/    react/
apps/
  landing/  → Vite + React 落地页（内嵌可交互 Demo）
  docs/     → VitePress 文档站（中英双语）
docs/
  duoscore-prd.md  → 产品需求文档
```

## 开发

环境要求：Node 20+（开发使用 Node 26）、pnpm 12（由 `packageManager` 指定），Bun 可选。

```bash
pnpm install
pnpm test          # Vitest 单元测试（core/render/player/editor/io/embed/react）
pnpm typecheck     # 全部包与应用
pnpm lint          # ESLint
pnpm build         # 先构建 packages（tsup）再构建 apps（Vite / VitePress）
pnpm test:e2e      # Playwright 端到端测试（需先 build，会自动启动 preview 服务）
pnpm dev           # 落地页 → http://localhost:5173
pnpm dev:docs      # 文档站 → http://localhost:5174/docs/
```

落地页环境变量：`VITE_DOCS_URL`（默认 `/docs/`）、`VITE_LIVE_URL`（默认 `https://duoscore.codists.space`）、`VITE_GITHUB_URL`（默认 `https://github.com/winrabbit/duoscore`）。
文档站环境变量：`VITE_LANDING_URL`（默认 `https://duoscore.codists.space`）。

### 一键部署

需要先登录 Cloudflare Wrangler（`pnpm exec wrangler login`）和 npm 的 `@duoscore` 组织账号（`npm login --registry=https://registry.npmjs.org`）；发布 npm 时会自动提示输入 2FA OTP。

```bash
pnpm deploy        # 构建 → 部署 Cloudflare Pages → 发布 npm 上尚未发布的新版本
pnpm deploy:cf     # 仅部署 Cloudflare Pages：落地页 / + 文档 /docs/
pnpm deploy:npm    # 仅发布 npm 包（按依赖顺序）
```

脚本默认要求工作区干净（可设置 `DEPLOY_ALLOW_DIRTY=1` 跳过），会自动跳过 npm 上已存在的版本，并支持 `NPM_OTP`、`NPM_REGISTRY`、`CF_PAGES_PROJECT`（默认 `duoscore`）、`CF_PAGES_BRANCH`（默认 `main`）环境变量。

在线试用：https://duoscore.codists.space · npm：https://www.npmjs.com/package/@duoscore/editor

## 当前进度

当前发布版本：**`0.3.4`**。

- **已完成**：简谱/五线谱双视图共享一个 `Score`，带印刷谱头部、增时线与连续选区色带；core Command/历史栈、移调、选区与示例曲（欢乐颂 / 铃儿响叮当 / 小星星 / 弥渡山歌）；键盘优先编辑（简谱 1–7 / 五线谱 C–B 双输入法与自动/简谱/五线谱切换、可选输入音效、歌曲名称/作者、歌词、高低八度按钮、多选复制粘贴、带 1–7 音级下拉的倚音、`#` 升号变音记号）；AudioContext 播放、循环、变速、帧同步光标，以及外部音频/乐器同步与自动滚动；只读模式；导入 JSON/MusicXML/MIDI；导出 JSON/MusicXML/MIDI/SVG/PNG/PDF；可选水印；导入导出、明暗/语言（关闭后跟随系统）、只读、水印与自动滚动 API 开关；中英 i18n 与明暗主题；落地页（本地持久化在线 Demo）与双语文档站；`@duoscore/embed` Web Component / IIFE 产物与 `@duoscore/react`。
- **暂未包含**：OMR 或图片/PDF 曲谱导入、MIDI 实时录制、六线谱、和弦堆叠、多声部精细排版、账号与云存储；SoundFont 完整采样接入仍在路线图中（当前可注入自定义 `InstrumentSource`）。

## 协议

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc)

DuoScore 采用 [MIT + NO CLAUDE License（MITNC-1.0）](https://github.com/the-shop/mitnc) 源码可用协议：除 Anthropic, PBC 及其关联方、代表其行事的人员、Claude / Claude Code，以及相关的爬虫、模型、产品和训练/评估管线（**NO CLAUDE**）外，其余用户享有 MIT 式宽松权限。该协议不属于 OSI 认可的开源协议。

完整条款见 [LICENSE](./LICENSE)。

© 2026 DuoScore contributors
