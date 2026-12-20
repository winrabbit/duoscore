# PRD：duoscore —— 源码可用双谱记谱编辑器（TypeScript）

| 项目 | 内容 |
| --- | --- |
| 文档版本 | v3.0（定稿） |
| 日期 | 2026-12-20 |
| 状态 | 已定稿，待开发启动 |
| 项目名 | **duoscore**（npm 已验证可用） |
| 目标形态 | npm 源码可用库（多包）+ 落地页（含 Demo）+ 文档站 |
| 许可证 | MITNC-1.0（MIT + NO CLAUDE） |

---

## 1. 背景与目标

### 1.1 背景

现有记谱软件存在明显断层：MuseScore、Dorico、Sibelius 等专业五线谱软件不支持或仅通过陈旧插件间接支持简谱；EOP 简谱大师、JP-Word 等国产简谱软件闭源、格式私有、无法嵌入 Web 应用。公开源码的生态中缺少一个**同时支持五线谱与简谱、可编程集成、可在线编辑与播放**的编辑器。

### 1.2 项目目标

1. 开发 **duoscore**：一个 TypeScript 实现的乐谱编辑器库，原生支持五线谱与简谱两种视图，共享同一份数据模型。
2. 支持**在线编辑、播放、段落框选循环播放**。
3. 以 **MITNC-1.0（MIT + NO CLAUDE）源码可用协议**发布，拆分为多个 npm 包，可被任意 Web 应用嵌入（不限框架、支持零构建嵌入）。
4. 提供**落地页（内嵌可交互 Demo）**与**文档站**，作为产品门面与集成入口。

### 1.3 非目标（Out of Scope）

- 不做光学识谱（OMR，图片识别为谱面）。
- 不做 MIDI 实时录制输入（后续版本考虑）。
- 不做印刷出版级的极致排版（LilyPond 级别的精细间距调整）。
- 不支持吉他六线谱（Tablature，后续版本考虑）。
- 不做账号体系与云端存储（Demo 使用 localStorage/示例 API，存储由集成方自行实现）。

---

## 2. 目标用户与使用场景

| 用户 | 场景 |
| --- | --- |
| 音乐教育平台开发者 | 在课程页面嵌入谱面编辑器与播放组件，供学生框选难点段落循环跟练 |
| 第三方系统方 | 通过一条 `<script>` 标签或 npm 包，把 duoscore 集成进自己的 CMS/教学系统/小程序 WebView |
| 民乐/合唱团体 | 输入简谱，导出五线谱给管弦乐手，同一份数据两种记谱 |
| 独立开发者 | 在自己的 Web 产品中嵌入记谱功能，商业使用无许可证负担 |
| 音乐爱好者 | 浏览器中打简谱、试听、框选循环练习 |

---

## 3. 功能需求

### 3.1 优先级定义

- **P0**：v0.1 MVP 必须实现
- **P1**：v0.2–v0.3 实现
- **P2**：路线图，后续版本

### 3.2 谱面编辑（P0）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| F-01 | 简谱输入：键盘数字键 1–7 输入音级，自动映射当前调；`.` 加附点；方向键移动光标、改八度 | P0 |
| F-02 | 五线谱输入：鼠标点选线/间位置输入音符；步进式键盘快速输入（参考 Sibelius 步进输入） | P1 |
| F-03 | 时值编辑：附点、连音线、休止符（简谱 0） | P0 |
| F-04 | 歌词逐音符对齐输入 | P0 |
| F-05 | 调号、拍号、速度设置 | P0 |
| F-06 | 撤销 / 重做（Command 模式，操作历史栈） | P0 |
| F-07 | 音符复制 / 粘贴 / 删除 | P0 |
| F-08 | 移调（整体升降半音/八度，简谱表现为改调号 1=X） | P1 |
| F-09 | 多轨 / 多声部编辑 | P1 |
| F-10 | 五线谱⇄简谱视图切换时编辑光标位置保持同步 | P0 |
| F-11 | 简谱鼠标点选式输入（服务非键盘用户） | P2 |

### 3.3 谱面渲染（P0）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| R-01 | 简谱视图：数字、减时线（按时值自动分组）、高低八度点、调号（1=C…）、小节线、歌词行 | P0 |
| R-02 | 五线谱视图：符头、符干、符尾/连 beam、谱号、调号、拍号、歌词 | P1 |
| R-03 | 渲染为纯函数：`render(score, view) → SVG`，无框架依赖，可 SSR | P0 |
| R-04 | 自动布局：按拍号自动折行、小节宽度自适应 | P0 |
| R-05 | 打印 / 导出 PDF、PNG、SVG | P1 |
| R-06 | 简谱与五线谱对照混排视图（上五线下简谱） | P2 |

### 3.4 播放（P0）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| P-01 | 全曲播放 / 暂停 / 停止，谱面光标逐音符高亮 | P0 |
| P-02 | 高亮与音频严格同步：基于 AudioContext 时钟调度，零漂移 | P0 |
| P-03 | 鼠标框选音符区间（或按小节选取）→ 段落循环播放 | P0 |
| P-04 | 播放速度调节（0.5×–2×） | P0 |
| P-05 | 播放位置跳转（点击任意音符从此处播放） | P0 |
| P-06 | 音源：默认 Web Audio 合成音（零依赖），可注入 SoundFont 采样（smplr）或自定义音源 | P0 |
| P-07 | 多轨混音播放 | P1 |

### 3.5 国际化与主题（P0）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| T-01 | 中英双语：所有 UI 文案（编辑器工具栏、播放控制、Demo、落地页、文档站）提取为语言包 | P0 |
| T-02 | 语言默认**英语**，首次访问根据浏览器 `navigator.language` 自动检测；用户手动切换后记忆选择（localStorage） | P0 |
| T-03 | **明暗双主题**：CSS 变量驱动，默认跟随系统（`prefers-color-scheme`），可手动切换并记忆选择 | P0 |
| T-04 | 主题与语言作为编辑器实例的配置项暴露，集成方可强制指定或交给终端用户 | P0 |
| T-05 | 语言包结构支持社区贡献更多语言（预留 key 结构，不翻译不显示 fallback 英语） | P1 |

### 3.6 第三方系统集成（P0）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| E-01 | **npm 深度集成**：核心包不依赖任何框架，React/Vue/Angular/原生 JS 均可接入 | P0 |
| E-02 | **零构建嵌入**：发布 `@duoscore/embed` 独立产物（单 JS 文件），第三方页面插入一条 `<script>` 标签即可使用 | P0 |
| E-03 | **Web Component 封装**：暴露 `<duoscore-editor>` 自定义元素，属性/JS API 控制配置（见 §4.6） | P0 |
| E-04 | 嵌入实例支持只读模式（仅查看＋播放，隐藏编辑 UI），供展示型集成 | P0 |
| E-05 | 实例提供完整 JS API：加载/导出 JSON、播放控制、设置选区循环、监听事件（`change`、`play`、`selectionChange`…） | P0 |
| E-06 | 样式隔离：嵌入样式使用 CSS 变量＋Shadow DOM（或自动生成唯一 class 前缀），避免污染宿主页面 | P0 |
| E-07 | iframe 嵌入方案与 postMessage API 说明文档，供无法引入脚本的环境（如部分 CMS）使用 | P1 |
| E-08 | 官方集成指南文档：React/Vue/原生 JS/iframe 四种接入方式各有最小示例 | P1 |

### 3.7 文件格式与互通

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| I-01 | 原生 JSON 格式（直接对应数据模型，可序列化/反序列化） | P0 |
| I-02 | MusicXML 导入 | P1 |
| I-03 | MusicXML 导出 | P1 |
| I-04 | MIDI 导入 / 导出 | P2 |

### 3.8 落地页与文档站（P0）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| W-01 | **落地页**：项目定位一句话说明、特性展示（双谱视图、播放、框选循环）、内嵌**可交互 Demo**（与库同源，非录屏/截图）、快速上手代码片段、GitHub/npm 链接 | P0 |
| W-02 | **文档站**：快速开始、架构说明、数据模型、Core/Render/Player API 参考、集成指南（见 E-08）、i18n 贡献指南 | P0 |
| W-03 | 落地页与文档站同享 i18n（中英）与明暗主题实现，自身即是集成方案的示范 | P0 |
| W-04 | Demo 数据可持久化（localStorage），刷新不丢失 | P1 |

---

## 4. 技术架构

### 4.1 核心原则

1. **单一数据模型**：五线谱与简谱是同一 model 的两种渲染视图；转调、互转、段落选取只实现一份逻辑。
2. **渲染层无框架依赖**：核心库不依赖 React/Vue，以纯 TS + SVG 实现；框架绑定单独发包。
3. **一切皆纯函数**：渲染为纯函数，编辑为 Command（可撤销），便于测试与 SSR。
4. **面向集成设计**：所有面向用户的功能（语言、主题、只读、回调）都是实例配置项，第三方系统不被迫接受默认行为。

### 4.2 数据模型（单一事实来源）

```ts
interface Score {
  key: number;              // 调号，半音偏移；简谱调号 1=C 即 key = 0
  timeSignature: [number, number];
  tempo: number;            // BPM
  tracks: Track[];
}

interface Track {
  name: string;
  notes: Note[];            // 扁平数组；小节线由时值按拍号推导
}

interface Note {
  pitch: number;            // MIDI 音高，60 = C4
  duration: number;           // 四分音符 = 1；附点 = 1.5
  lyric?: string;
  tie?: boolean;            // 连音线延至下一音符
}

const REST = -1;            // pitch 为 REST 表示休止符
```

设计要点：小节线、简谱减时线分组**不存储**，由拍号与时值自动推导，保证模型最小化。

### 4.3 Monorepo 包结构（npm 命名已定）

```
duoscore/                        ← GitHub 仓库 github.com/<org>/duoscore
├── packages/
│   ├── core/                    → npm: @duoscore/core
│   │     数据模型、Command、撤销重做、转调、时值运算
│   ├── render/                  → npm: @duoscore/render
│   │     model → SVG 纯函数渲染，staff / jianpu 双视图（CSS 变量主题）
│   ├── player/                  → npm: @duoscore/player
│   │     AudioContext 调度器：播放、段落循环、变速、音源注入
│   ├── editor/                  → npm: @duoscore/editor
│   │     编辑交互 + 光标模型：键盘/鼠标输入、选区、i18n 语言包、主题适配
│   ├── embed/                   → npm: @duoscore/embed（CDN 单文件产物）
│   │     Web Component 封装 + <script> 零构建嵌入 + 配置/事件 API
│   ├── io/                      → npm: @duoscore/io
│   │     JSON / MusicXML / MIDI 导入导出
│   └── react/                   → npm: @duoscore/react（P1）
│         React 绑定组件
├── apps/
│   ├── landing/                 落地页：内嵌可交互 Demo（Cloudflare Pages）
│   └── docs/                    文档站（Cloudflare Pages）
└── packages/editor/src/i18n/    en.json / zh.json 语言包（可被 embed 复用）
```

包统一发布到 npm 的 `duoscore` 组织下，采用 `@duoscore/*` scope 命名（`core`、`render`、`player`、`editor`、`io`、`embed`、`react`）。每个包输出 ESM + CJS + `.d.ts`，tree-shaking 友好。

### 4.4 关键机制

**编辑：Command 模式**

```ts
interface Command {
  do(score: Score): void;
  undo(score: Score): void;
  label: string;            // "输入音符" "删除" 等，用于历史面板
}
```

**播放：Web Audio 时间轴调度（禁止 setTimeout 链）**

- 播放前将音符序列换算为绝对时间轴；
- 以 25ms 定时器提前调度未来 200ms 内的事件（noteOn / 高亮），避免主线程卡顿断音；
- 高亮时刻由 AudioContext 时钟换算，与音频零漂移；
- 段落循环：到达区间末尾时重置调度起点，循环点强制对齐音符边界；含 tie 的音符整体纳入循环区间。

**选区模型（编辑与循环播放的统一基础）**

```ts
interface Selection {
  trackIndex: number;
  start: number;            // 音符下标
  end: number;              // 不含
}
```

### 4.5 国际化与主题机制

- **i18n**：各包自带 `en.json`（权威 key 集合）；`zh.json` 等语言包由 editor/embed 层按需合并。检测顺序：手动选择（localStorage）→ `navigator.language` → 回退 `en`。所有文案函数 `t(key, vars?)` 纯 TS 实现，不依赖框架 i18n 库。
- **主题**：渲染层 SVG 与编辑器 UI 全部使用 CSS 自定义属性（`--duoscore-bg`、`--duoscore-fg`、`--duoscore-accent`…）定义颜色；默认 `prefers-color-scheme` 自动匹配，手动切换写 `data-duoscore-theme="dark|light"` 并记忆。集成方可用自己的 CSS 变量覆盖，实现品牌色适配。

### 4.6 第三方集成 API（Web Component 形态）

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
<duoscore-editor
  view="jianpu"            <!-- jianpu | staff -->
  lang="auto"              <!-- auto | en | zh -->
  theme="auto"             <!-- auto | light | dark -->
  readonly="false"
  src="/scores/xxx.json">
</duoscore-editor>
```

```js
const el = document.querySelector('duoscore-editor');
el.loadScore(json);          // 加载谱面
el.getScore();               // 导出 JSON
el.play(); el.pause();
el.setLoopRange(8, 16);      // 段落循环
el.addEventListener('change', e => save(e.detail.score));
el.addEventListener('selectionChange', e => { /* e.detail.selection */ });
```

### 4.7 技术栈

| 项 | 选型 | 理由 |
| --- | --- | --- |
| 语言 / 构建 | TypeScript 5 + tsup（ESM + CJS + d.ts）；embed 包额外产出 IIFE 单文件 | npm 库标准 + CDN 嵌入需求 |
| 开发 / 运行 | Bun；落地页/文档站部署 Cloudflare Pages，示例存储 API 用 Workers | 与既定技术栈一致；渲染全在浏览器 |
| 前端（落地页/文档站） | Vite + React（落地页、Demo）/ VitePress（文档站） | 生态成熟，i18n/主题机制与库共用 |
| 五线谱绘图 | VexFlow（MIT）打底 + 自绘扩展 | 成熟、纯 TS 友好 |
| 简谱排版 | 自绘 SVG（排版逻辑可参考 MIT 的 open-fanqie） | 无现成库 |
| 音源 | 默认 Web Audio 合成音（零依赖）；smplr 采样为可选增强 | 首屏体积可控，依赖可注入 |
| 测试 | Vitest（模型/渲染快照）+ Playwright（编辑器 E2E，含主题/i18n 用例） | |
| 质量 | strict 模式、ESLint + Prettier、changesets 版本管理 | |

---

## 5. 发布与许可规划

### 5.1 发布形态

- Monorepo：pnpm workspace + changesets，自动版本号与 changelog；
- 语义化版本；首发时先发布 0.0.1 占位 npm 包名，再按里程碑迭代；
- `@duoscore/embed` 同步发布到 npm 并接入 jsDelivr/unpkg CDN，保证 §4.6 的 `<script>` 一行接入可用。

### 5.2 许可与治理

| 项 | 决策 |
| --- | --- |
| 许可证 | MITNC-1.0（MIT + NO CLAUDE；除 Anthropic/Claude 及其关联方外享有 MIT 式宽松权限，允许商业闭源使用；非 OSI 开源） |
| 仓库 | GitHub：`duoscore/duoscore`（注册前手动确认组织名可用）；main 分支保护 + PR 评审 + CI（测试/类型检查/构建） |
| 文档 | 英文 README（社区协作必需）+ 中文文档（简谱用户主要在国内）；交互式 Playground（StackBlitz 模板） |
| 贡献 | CONTRIBUTING.md：Bun 开发环境、Conventional Commits、PR 流程；语言包与主题贡献单独指引（降低社区参与门槛） |
| 行为准则 | Contributor Covenant |
| 演示入口 | 落地页＝Cloudflare Pages，README 置顶链接 |
| SEO 关键词 | jianpu editor、numbered notation、简谱编辑器、MusicXML、notation editor、embeddable notation |

### 5.3 里程碑

| 版本 | 内容 | 验收标准 |
| --- | --- | --- |
| v0.1（5–6 周） | @duoscore/core / -render（仅简谱视图）/ -player / -editor；**i18n（中英）与明暗主题**；**落地页（含可交互 Demo）+ 文档站骨架** | Demo 完整输入简谱并框选循环播放；落地页双语、双主题；文档站可访问 |
| v0.2 | 五线谱视图与编辑、视图切换光标同步、撤销重做、移调、JSON 持久化 | 同一份数据双视图互转编辑，光标同步 |
| v0.3 | **@duoscore/embed（Web Component + CDN 单文件）**、MusicXML 导入导出、PDF/PNG 导出、@duoscore/react、全量包发布 | 第三方页面用一条 `<script>` 嵌入可工作的编辑器；React 项目 npm 接入通过集成测试 |
| v1.0 | 多轨、歌词排版完善、集成指南四例齐全、性能优化（万级音符流畅渲染）、文档站补全 | 社区用户按文档即可完成集成，无需作者答疑 |

---

## 6. 验收标准

### 6.1 v0.1 MVP

1. 浏览器打开落地页 Demo，纯键盘输入完整简谱（含附点、休止、歌词），实时渲染无错位；
2. 点击播放，谱面光标与音频严格同步（连续播放 10 分钟漂移 < 50ms）；
3. 框选任意段落循环播放 100 次无漂移、无内存泄漏（堆栈稳定）；
4. 0.5×/1×/2× 变速播放时值准确；
5. 浏览器语言为中文时界面自动显示中文，手动切换后刷新保持；系统深色模式下自动深色，手动切换后刷新保持；
6. 落地页与文档站在移动端视口（375px）布局无错乱。

### 6.2 v0.3 集成验收

1. 空白 HTML 页面引入 `<script>` ＋ `<duoscore-editor>` 后编辑器可输入、渲染、播放；
2. 宿主页面已有自定义 CSS 变量与样式，嵌入编辑器样式无冲突（Shadow DOM 隔离验证）；
3. `readonly` 模式下无编辑 UI，播放与选区循环可用；
4. React/Vue 最小示例各 20 行以内完成接入。

---

## 7. 风险与对策

| 风险 | 等级 | 对策 |
| --- | --- | --- |
| 五线谱排版复杂度失控（VexFlow 行为与预期不符） | 高 | v0.1 先只交付简谱；五线谱单独里程碑，必要时降级为全自绘 SVG |
| 段落循环在连音线/跨小节处出现切音 | 中 | 循环点强制对齐音符边界；含 tie 的音符整体纳入循环区间 |
| 简谱多声部排版错位 | 中 | v0.1 单声部；多声部设计前先做排版算法原型 |
| Shadow DOM 嵌入与宿主页面事件/字体冲突 | 中 | 提供 `shadow: false` 回退模式（自动唯一 class 前缀）；字体使用系统栈 + 可注入 |
| i18n/主题代码渗入业务逻辑导致后续语言、主题难扩展 | 中 | T-05 的语言包结构与 CSS 变量机制在 v0.1 就位的强约束；Code Review checklist 强制 |
| CDN 嵌入产物体积过大影响第三方页面 | 中 | embed 产物按视图代码分包懒加载（首屏仅简谱渲染器）；目标 gzip < 150KB |
| 源码公开后维护压力大 | 低 | 严格 scope（见非目标）；issue 模板引导；core API 尽早稳定 |

---

## 8. 开放问题决议记录

| 问题 | 决议 |
| --- | --- |
| 项目与包命名 | **duoscore**，sub-package 为 `@duoscore/*`（发布到 npm `duoscore` 组织） |
| 五线谱在 MVP 中是否可编辑 | MVP（v0.1）仅简谱可编辑；五线谱 v0.2 起可编辑 |
| 是否支持简谱鼠标点选输入 | 纳入 P2，v0.1 以键盘输入为主交互 |
| 简线对照混排是否提前 | 维持 P2，v0.3 后评估社区呼声 |
| i18n 默认语言与切换 | 默认英语；`navigator.language` 自动检测；手动切换记忆（T-02） |
| 主题默认行为 | 跟随系统（`prefers-color-scheme`）；手动切换记忆（T-03） |
| 第三方系统集成形态 | 三层：npm 包（深度）＋ Web Component/`<script>`（零构建）＋ iframe（受限环境），见 §3.6 |
