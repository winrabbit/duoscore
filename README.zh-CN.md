# DuoScore

**一份乐谱，两种记谱。** 源码可用（source-available）TypeScript 乐谱编辑器：原生支持**简谱**与**五线谱**双视图，共享同一份数据模型，提供基于音频时钟的精准播放、框选段落循环跟练，以及一条脚本即可嵌入的 Web Component。

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc) [![NO CLAUDE](https://img.shields.io/badge/NO-CLAUDE-b91c1c)](https://github.com/the-shop/mitnc)

**在线试用：** [duoscore.codists.space](https://duoscore.codists.space) · **npm：** [`@duoscore/editor`](https://www.npmjs.com/package/@duoscore/editor) · **GitHub：** [winrabbit/duoscore](https://github.com/winrabbit/duoscore)

[English](./README.md) · [文档站源码](./apps/docs) · [落地页与在线 Demo 源码](./apps/landing) · [npm 组织](https://www.npmjs.com/org/duoscore)

## 为什么选择 DuoScore？

- **单一数据模型**：简谱与五线谱是同一个 `Score` 的两种纯 SVG 视图；移调、光标同步与循环播放只实现一次。
- **零漂移播放**：音符按 `AudioContext.currentTime` 提前 200ms 调度，高亮光标读取同一时钟。
- **框选循环练习**：在音符上拖动或双击小节即可循环一句难点，连音线整体纳入，支持 0.5×–2× 变速。
- **键盘优先的简谱输入**：1–7 音级、0 休止、附点、连音线、八度、时值、逐音符歌词、撤销/重做。
- **随处嵌入**：CDN 单文件 `<script>` 接入 `<duoscore-editor>`，或通过 npm 在 React / Vue / 原生 JS 中使用，亦提供 iframe `postMessage` 桥接。
- **默认双语与明暗主题**：内置中英文案，自动检测浏览器语言并记忆；明暗主题由 CSS 变量驱动，可覆盖品牌色。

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
  view: 'jianpu', // 或 'staff'
  lang: 'auto', // auto | en | zh
  theme: 'auto', // auto | light | dark
});

editor.on('change', (score) => localStorage.setItem('score', JSON.stringify(score)));
editor.setLoopRange(8, 16);
editor.play();
```

### 一条脚本标签（CDN / Web Component）

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>

<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>
```

```js
const el = document.querySelector('duoscore-editor');
el.setLoopRange(8, 16);
el.play();
el.addEventListener('change', (e) => save(e.detail.score));
el.addEventListener('selectionChange', (e) => console.log(e.detail.selection));
```

### React

```tsx
import { DuoScore } from '@duoscore/react';
import { createDemoScore } from '@duoscore/core';

<DuoScore score={createDemoScore()} view="jianpu" lang="auto" theme="auto" />;
```

Vue、原生 JS、Web Component 与 iframe 接入示例见[文档](./apps/docs)。

## 包结构

| 包                                      | 职责                                                                 |
| --------------------------------------- | -------------------------------------------------------------------- |
| [`@duoscore/core`](./packages/core)     | 数据模型、Command、撤销重做、时值、音高/调号映射、JSON 校验、示例谱  |
| [`@duoscore/render`](./packages/render) | 简谱/五线谱纯函数 SVG 渲染、主题 token                               |
| [`@duoscore/player`](./packages/player) | AudioContext 预调度、循环/变速、默认合成音、可注入音源               |
| [`@duoscore/editor`](./packages/editor) | 框架无关编辑器、工具栏、选区、i18n 与主题工具                        |
| [`@duoscore/io`](./packages/io)         | JSON、MusicXML、MIDI 与 PDF 导入导出                                 |
| [`@duoscore/embed`](./packages/embed)   | `<duoscore-editor>` Web Component、`attachIframeBridge`、IIFE 单文件 |
| [`@duoscore/react`](./packages/react)   | React 绑定组件与 ref API                                             |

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

已实现 v0.1 MVP 及部分 v0.2/v0.3 能力：

- **已完成**：core 模型与 Command/历史栈；印刷谱样式简谱渲染（增时线、连续选区）；样式一致的五线谱渲染；播放器预调度、循环、变速与帧同步光标；编辑器键盘输入、单音符高/低八度按钮、歌曲名称/作者编辑、歌词、Shift/Ctrl 多选与多音符复制粘贴、拖选/双击循环、撤销重做、移调、只读模式、JSON/MusicXML/MIDI/PDF 导出；中英 i18n 与明暗主题 token；落地页与本地持久化 Demo（可选多首示例曲目：欢乐颂 / 铃儿响叮当 / 小星星，含只读预览）；双语文档站；JSON + MusicXML + MIDI + PDF 导入导出；`@duoscore/embed` Web Component 与 IIFE 产物；`@duoscore/react`。
- **暂未包含**：OMR、MIDI 实时录制、六线谱、和弦堆叠、多声部精细排版、账号与云存储；SoundFont 完整采样接入仍在路线图中（当前可注入自定义 `InstrumentSource`）。

## 协议

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc)

DuoScore 采用 [MIT + NO CLAUDE License（MITNC-1.0）](https://github.com/the-shop/mitnc) 源码可用协议：除 Anthropic, PBC 及其关联方、代表其行事的人员、Claude / Claude Code，以及相关的爬虫、模型、产品和训练/评估管线（**NO CLAUDE**）外，其余用户享有 MIT 式宽松权限。该协议不属于 OSI 认可的开源协议。

完整条款见 [LICENSE](./LICENSE)。

© 2026 DuoScore contributors
