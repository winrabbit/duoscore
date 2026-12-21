# duoscore 特性更新记录

> 对应 PRD：[duoscore-prd.md](./duoscore-prd.md)
> 更新日期：2026-12-20
> 覆盖范围：v0.1 MVP 之上的交互、渲染、导出与演示增强

本次迭代围绕「版式对齐简谱印刷样式、补全编辑与导出能力、完善偏好记忆与演示体验」展开，以下为全部新增/变更特性及对应 API。

---

## 1. 简谱印刷谱版式

参考传统简谱排版调整了 `@duoscore/render` 的简谱渲染：

- **增时线**：二分音符显示 `X -`，附点二分/三拍显示 `X - -`，全音符显示 `X - - -`；版面宽度、点击命中区域、选区与光标位置均把增时线计算在内。新增核心工具 `getExtensionDashes(duration)`。
- **调号与拍号**：头部改为印刷谱样式——大号调号字母 `1=C`（`C` 为 44px 加粗）、上下叠排的分数拍号 `4/4`、右上角作者署名、弱化速度标记 `♩ = 96`。标题存在时显示在顶部居中。
- **音符排版**：数字 24px 加粗；减时线、增时线、附点、高低八度点同步加粗放大（八度点最多显示 3 个）；行高与行距相应调整。
- **连续选区色带**：选区不再逐音符画圆角框，而是按行、按连续选中音符段绘制连续矩形色带；非连续多选时按连续段分别绘制多条色带。当前音符与播放高亮仍保留。

## 2. 五线谱与简谱样式统一

- 五线谱视图复用相同的印刷谱头部（大号 `1=X`、叠排拍号、速度、作者、标题）。
- 五线谱同样使用按行连续选区色带（支持非连续多选的多段色带）。
- 五线谱与简谱视图切换时保持相同光标位置与选区下标。
- 视图中「五线谱」统一排在「简谱」之前：
  - 工具栏视图切换顺序：**五线谱 / Staff** → **简谱 / Jianpu**
  - 落地页双谱对照卡片顺序：Staff（五线谱）在上，Jianpu（简谱）在下
  - 相关介绍文案统一为“五线谱与简谱”

## 3. 标题与作者编辑

- 工具栏顶部新增 **歌曲名称 / Title** 与 **作者 / Author** 输入框，对应 `Score.title` / `Score.composer`。
- 输入时实时更新谱面标题与右上角署名；失去焦点自动去除首尾空格；清空输入即移除对应字段。
- 连续输入合并为一步撤销/重做；只读模式下隐藏输入框。
- 标题字体调整为 **28px、700 加粗**，并增加距离上方工具栏的留白（记谱区域顶部内边距 20px，移动端 14px；标题基线 44px），简谱、五线谱与 PDF 导出一致生效。

新增核心命令与编辑器 API：

```ts
import { UpdateMetaCommand, SetTitleCommand, SetComposerCommand } from '@duoscore/core';

editor.setTitle('铃儿响叮当');
editor.setComposer('James Lord Pierpont');
// Web Component / React 同样提供 setTitle / setComposer
```

## 4. 单音符高低音（八度）调节

- 工具栏音符编辑区新增 **低音 / Lower** 与 **高音 / Higher** 按钮，对当前选中音符升高/降低一个八度。
- 与键盘 `↑` / `↓` 行为一致：自动增删简谱高/低八度点，五线谱音符同步移动；调整后的八度沿用到后续输入音符；支持撤销/重做。
- 没有有效音符或当前音符为休止符 `0` 时按钮自动禁用。
- 与整曲移调按钮 `♯↓` / `♯↑`（整体升降半音并改调号）区分。

## 5. 只读模式

- 配置方式：`createEditor({ readonly: true })`、`editor.setReadonly(true)`、`editor.isReadonly()`，或 `<duoscore-editor readonly>`（`readonly="false"` 可关闭）。
- 只读模式下隐藏歌曲名称/作者、调号、拍号、速度、时值、歌词、高音/低音、撤销重做等编辑控件。
- 保留播放/暂停、停止、速度、视图切换、主题/语言切换、点击音符跳转、拖选与 Shift/Ctrl 多选循环，以及 JSON / MusicXML / MIDI / PDF 导出。
- 落地页 Demo 新增 **只读模式** 切换按钮；只读时“恢复示例”“清空”等编辑按钮同步禁用。

## 6. 导出能力扩展：JSON / MusicXML / MIDI / PDF

### 6.1 编辑器与 Demo 入口

- 编辑器工具栏新增 **导出…** 下拉：JSON / MusicXML / MIDI / PDF（只读模式同样可用）。
- 落地页 Demo 提供独立导出按钮：导出 JSON / 导出 MusicXML / 导出 MIDI / 导出 PDF；文件名自动使用歌曲名称（如 `Ode-to-Joy.mid`、`Ode-to-Joy.pdf`）。

### 6.2 API

```ts
// 编辑器
editor.exportJSON();                       // string
editor.exportMusicXML();                   // string
editor.exportMIDI();                       // Uint8Array
await editor.exportPDF({ orientation: 'portrait' }); // Promise<Uint8Array>
editor.downloadScore('pdf');               // 触发浏览器下载
editor.downloadPDF();
```

`exportScore(format, options?)` 支持 `'json' | 'musicxml' | 'midi' | 'pdf'`，其中 `'pdf'` 返回 `Promise<Uint8Array>`。

### 6.3 MIDI（`@duoscore/io`）

- `exportMIDI(score, options?) → Uint8Array`：标准 MIDI 文件（format 1，默认 480 ticks/quarter）；第 0 轨写入名称、速度（`FF 51`）、拍号（`FF 58`）、调号（`FF 59`）；每条乐谱轨生成独立 `MTrk`；同音高连续连音线音符合并为持续音；保留末尾休止；可配置 `ticksPerQuarter`。
- `importMIDI(data) → Score`：解析 format 0/1 MIDI，支持 running status、速度/拍号/调号元事件、轨道名、音符起止与末尾静音；重叠和弦简化为单声部；非法数据抛出明确错误。
- `io.importMIDI` / `io.exportMIDI` 同步暴露。

### 6.4 PDF（`@duoscore/io`）

- `exportPDF(score, options?) → Promise<Uint8Array>` 与 `exportPDFBlob(score, options?) → Promise<Blob>`：
  - 按当前视图渲染 SVG（默认 `'staff'`，可选 `'jianpu'`），注入主题 token（默认打印友好的 `'light'`，可选 `'dark'`）并高分辨率栅格化；
  - 默认 A4 纵向、36pt 页边距，自动按页高切分为多页 PDF；JPEG 页面作为 Image XObject 嵌入 PDF 1.4；
  - 选项：`view`、`theme`、`width`（默认 1000）、`scale`（默认 2）、`pageSize`（`'a4' | 'letter'`）、`orientation`（`'portrait' | 'landscape'`）、`margin`、`quality`。
- `buildImagePdf(pages, options) → Uint8Array`：纯字节级 PDF 构建器（无 DOM 依赖）；`PDF_PAGE_SIZES` 提供页面尺寸。
- `exportPDF` / `exportPDFBlob` 需要浏览器 Canvas 环境，Node/jsdom 下会抛出明确错误。

### 6.5 其他入口

- **@duoscore/embed**：新增 `exportJSON`、`exportMusicXML`、`exportMIDI`、`exportPDF`、`downloadScore(format, options?)`、`downloadPDF(options?)`；iframe 桥接 `duoscore:export` 支持 `format: 'pdf'`（异步返回）。
- **@duoscore/react**：ref 句柄新增 `exportScore`、`exportPDF`、`downloadScore`、`downloadPDF`。

## 7. 多选音符与复制粘贴

- 多选方式：
  - 拖动框选连续音符（同时可开启循环）；
  - `Shift + 点击` 或 `Shift + ←/→` 从锚点连续选择；
  - `Ctrl/⌘ + 点击` 逐个加选/减选，支持不连续多选（选区以可选字段 `Selection.indices` 保存）；
  - `Ctrl/⌘ + A` 全选。
- 工具栏 **复制 / 粘贴** 按钮加上文字标签与快捷键提示；也支持 `Ctrl/⌘+C`、`Ctrl/⌘+V`。
- 复制/粘贴保留歌词、连音线、时值，按顺序整段插入光标处；通过无障碍 live region 播报“已复制/已粘贴 N 个音符”。
- 选区删除支持非连续多选：新增 `RemoveIndicesCommand`，一次操作删除全部选中音符并可一步撤销。
- 非连续多选时循环按钮禁用，状态栏显示“已选 N 个音符”。
- 新增编辑器 API `getSelectedIndices()` 与核心选择工具 `selectionIndices`、`makeIndicesSelection`、`isContiguousSelection`，`clampSelection` / `selectionLength` / `selectionContains` 同步支持 `indices`。
- 渲染层为非连续选区按连续段绘制多条选区色带。

## 8. 默认视图与偏好记忆

- 编辑器与嵌入组件默认视图改为 **五线谱**（staff）。
- 若用户在工具栏选择 **简谱**，选择会写入 `localStorage`（键 `duoscore.view`）；下次打开/刷新直接显示简谱；切回五线谱同样记忆。
- 解析顺序：显式 `view: 'jianpu' | 'staff'` 强制指定 → 已保存偏好 → 默认 `'staff'`。
- 新增导出：`DEFAULT_VIEW`、`VIEW_STORAGE_KEY`、`resolveView()`、`getStoredView()`、`setStoredView()`、`normalizeViewMode()`、`normalizeViewSetting()`。
- 编辑器新增 `setView(view, { persist? })` 与 `setViewSetting(setting)`；Web Component 的 `view` 属性支持 `auto | jianpu | staff`。

## 9. 演示曲目与落地页 Demo

- 新增多首可选示例曲（核心包 `DEMO_SCORES`）：
  - 欢乐颂 Ode to Joy（C 大调 4/4，8 小节，30 音符）
  - **铃儿响叮当 Jingle Bells**（C 大调 4/4，16 小节，49 音符）
  - 小星星 Twinkle, Twinkle, Little Star（C 大调 4/4，12 小节，42 音符）
- 新增核心 API：`createJingleBellsScore()`、`createTwinkleTwinkleScore()`、`DEMO_SONG_IDS`、`DEMO_SCORES`、`getDemoScore(id)`、`createDemoScoreById(id)`。
- Demo 栏新增“示例曲目”下拉，可切换多首示例曲；当前选择与编辑内容保存到 `localStorage`（`duoscore.landing.demo.v1`、`duoscore.landing.demo.song`），刷新后保留；“恢复示例”重新加载当前选中的示例曲。
- 修复记谱区域偶发蓝色焦点边框：移除 `.ds-score` 的 focus outline，并显式设置 `.ds-score:focus` / `:focus-visible` 的 `outline: none; box-shadow: none;`；其他按钮/输入控件的键盘焦点提示保留。
- 品牌标识由“双”字改为高音谱号 `𝄞` 设计：橙色渐变圆角方块 + 音乐字体谱号，落地页头部/页脚、favicon 与文档站 logo 同步更新。
- 落地页视觉优化：首屏增加谱号水印与标题笔触高亮，特性卡片/代码块/包列表升级层次与悬停反馈，Demo 操作栏重组为状态区 + 导出分组，页脚新增 CTA 区块，并加入滚动渐显动效与移动端适配。
- 新增一键部署脚本（`pnpm deploy` / `deploy:cf` / `deploy:npm`）：自动构建、部署 Cloudflare Pages（落地页 + 文档站）并按依赖顺序发布 npm 新版本；同时在落地页、文档站、README 与包元数据中补充在线试用地址 https://duoscore.codists.space 和 npm 地址。
- 协议更换为 MIT + NO CLAUDE License（MITNC-1.0，https://github.com/the-shop/mitnc）：更新 LICENSE、npm 包元数据、README 与文档；落地页/文档站增加「MITNC-1.0 · NO CLAUDE」标识，添加禁止 ClaudeBot 等 Anthropic 爬虫的 robots.txt；npm 包版本升至 0.1.1。
- 新增 `docs/assets/editor-demo.png` 编辑器截图并关联到中英文 README；新增根目录 `AGENTS.md` 与中英文《AI Agent 指南》文档，明确无头 API、Web Component/`createEditor` 调用方式、稳定选择器、键盘快捷键与数据单位约定。

## 10. 包与 API 变更速查

| 包 | 本次新增/变更 |
| --- | --- |
| `@duoscore/core` | `getExtensionDashes`、`UpdateMetaCommand`、`SetTitleCommand`、`SetComposerCommand`、`RemoveIndicesCommand`；`Selection.indices` 可选字段、`selectionIndices`、`makeIndicesSelection`、`isContiguousSelection`；示例曲 `createJingleBellsScore` / `createTwinkleTwinkleScore` / `DEMO_SCORES` / `getDemoScore` / `createDemoScoreById` |
| `@duoscore/render` | 简谱增时线、印刷谱头部、标题 28px 与留白、五线谱共用头部、连续/多段选区色带；`render()` 函数默认视图保持 `'jianpu'` 不变 |
| `@duoscore/editor` | 标题/作者输入、高音/低音按钮、只读模式完善、导出下拉（JSON/MusicXML/MIDI/PDF）、多选与复制粘贴、`setTitle`/`setComposer`、`exportPDF`/`downloadPDF`、`setView` 持久化、`setViewSetting`、`getSelectedIndices`、默认视图改为 `staff` |
| `@duoscore/io` | `exportMIDI` / `importMIDI`、`exportPDF` / `exportPDFBlob` / `buildImagePdf` / `PDF_PAGE_SIZES`；新增依赖 `@duoscore/render` |
| `@duoscore/embed` | 元素方法 `setTitle` / `setComposer` / `exportScore` / `exportJSON` / `exportMusicXML` / `exportMIDI` / `exportPDF` / `downloadScore` / `downloadPDF`；iframe 桥接导出支持 PDF；`view` 属性默认 `auto` |
| `@duoscore/react` | `view` 支持 `'auto'`；ref 句柄增加 `setTitle` / `setComposer` / `exportScore` / `exportPDF` / `downloadScore` / `downloadPDF` |
| `apps/landing` | 多示例曲下拉、只读模式开关、JSON/MusicXML/MIDI/PDF 导出、偏好与内容持久化、五线谱优先展示 |
| `apps/docs` | 中英文文档已同步上述 API、布局、只读、多选、导出（含 PDF/MIDI）与示例曲说明 |

## 11. 兼容性与迁移提示

- **默认视图变更**：编辑器 / Web Component 未指定 `view` 时默认五线谱（此前为简谱）；如需固定简谱请显式传入 `view: 'jianpu'` 或 `<duoscore-editor view="jianpu">`。
- **导出 API 变更**：`ScoreExportFormat` 新增 `'pdf'`；`exportScore('pdf')` / `exportPDF()` 返回 `Promise<Uint8Array>`，其他格式仍为同步返回。
- **新增本地存储键**：`duoscore.view`（视图偏好）、`duoscore.landing.demo.song`（Demo 当前示例曲）；已有的 `duoscore.lang`、`duoscore.theme`、`duoscore.landing.demo.v1` 保持不变。
- `render(score, view)` 默认视图仍为 `'jianpu'`（纯函数渲染器未变更默认值），仅编辑器默认视图改为五线谱。

## 12. 验证

- 单元测试（Vitest）：**94 项全部通过**（core / render / player / editor / io / embed / react）
- E2E（Playwright）：**16 项全部通过**（桌面与 375px 移动端、多示例曲切换与持久化、视图默认与记忆、只读模式、多选与复制粘贴、JSON/MusicXML/MIDI/PDF 实际下载校验、Shadow DOM 隔离、文档站双语）
- `pnpm lint`、`pnpm typecheck`、`pnpm format:check`、`pnpm build` 均通过
- 文档站同步：`apps/docs/` 中英文 API、集成指南与入门文档均已更新

## 13. 倚音（和弦音记号）与 SVG / PNG 导出

- **倚音支持**：`Score.Note` 新增可选 `grace?: { pitch: number; duration?: number }`，用于表示主音前的小装饰音（图中红框的高音小 `1` 接低音 `6`）。简谱渲染为左上小字号数字 + 双下划线 + 指向主音的弧线；五线谱渲染为带斜线的小倚音；支持 JSON 校验/深拷贝/移调、MusicXML `<grace/>` 导入导出、MIDI 与播放调度。
- **SVG / PNG 导出**：`@duoscore/io` 新增 `exportSVG` / `exportSVGBlob`（无头可用）与 `exportPNG` / `exportPNGBlob`（浏览器 Canvas，支持 `scale`、主题与视图选择）；`io` 聚合对象、`@duoscore/editor` 导出下拉与 `exportScore` / `downloadScore`、`@duoscore/embed` 元素方法及落地页 Demo 按钮全部同步加入 SVG / PNG。
- **临时曲谱更新**：弥渡山歌四处句尾低音 `6` 前补录小倚音 `1`；npm 包版本升至 `0.2.0`。
- **编辑器内添加倚音**：工具栏新增「倚音 / Grace」按钮（`data-action="grace"`）与 `G` 快捷键；选中音符后点击或按 `G` 添加/移除倚音（默认当前调的音级 `1`），通过新增核心命令 `SetGraceCommand` 支持撤销/重做；只读模式下隐藏按钮并禁用快捷键；底部操作提示同步显示 `G 倚音`。

## 14. 水印功能

- **可开关水印**：`@duoscore/render` 的 `RenderOptions.watermark` 支持字符串或 `{ text, enabled?, opacity?, fontSize?, angle?, color? }`，`enabled: false` 或空字符串时不渲染；水印以斜向平铺方式绘制在背景之上、谱面之下。
- **API**：`@duoscore/editor` 配置支持 `watermark`，新增 `setWatermark()` / `setWatermarkEnabled()` / `getWatermark()` / `isWatermarkEnabled()`；`<duoscore-editor>` 支持 `watermark` 与 `watermark-enabled` 属性及同名方法；`@duoscore/react` 支持 `watermark` / `watermarkEnabled` props 与 ref 方法。
- **导出同步**：SVG / PNG / PDF 的导出选项均支持 `watermark`，编辑器当前水印会自动带入导出；落地页支持 `?watermark=文本` 与 `watermarkEnabled=false` 便于测试。

## 15. 外部音频 / 乐器音源同步与自动滚动

- **自动滚动跟随**：编辑器新增 `followPlayback` 配置（默认 `true`）与 `setFollowPlayback()` / `isFollowPlayback()` / `scrollToNote(noteIndex, behavior?)`；播放或外部同步时在音符变化处以 `block: 'nearest'` 自动滚动到当前音符。
- **外部音源 API**：`setExternalPlayhead({ beat | seconds | noteIndex | playing: false } | null, { offsetSeconds?, tempo? })` 可直接由外部时钟/乐器驱动高亮与滚动；`attachAudioElement(media, { offsetSeconds?, tempo? })` 绑定 `<audio>` / `<video>`，监听 `play` / `pause` / `ended` / `seeked` 并用 `requestAnimationFrame` 按 `currentTime` 同步，返回清理函数；`detachAudioElement()` 可手动解绑。
- **标注与事件**：对应音符添加 `.is-playing` 高亮并派发 `playhead` 事件；外部播放会暂停内部 `ScorePlayer`，内部播放/暂停/停止会同步暂停已绑定的外部媒体。
- **封装同步**：`<duoscore-editor>` 与 `@duoscore/react` 同步暴露上述方法与 `followPlayback` prop；中英文 API 文档与 AI Agent 指南已更新。

## 16. 倚音音级编辑、外部乐谱导入与导入导出开关

- **倚音音级选择**：工具栏「倚音」按钮旁新增音级下拉（`data-action="grace-degree"`，选项 `无 / 1–7`）；选中音符后可直接设置为 2、3、4 等音级，`G` 快捷键使用当前所选音级切换倚音；支持撤销重做及所有渲染/导出。
- **外部乐谱导入**：工具栏新增「导入」按钮与隐藏文件选择框（`data-action="import-file"`），支持 `.json`、`.musicxml` / `.xml`、`.mid` / `.midi`，按扩展名/内容识别格式并调用 JSON / MusicXML / MIDI 解析器加载；失败时在状态区显示错误。新增 `importFile(file): Promise<boolean>` API（Editor / Web Component / React）。
- **导入导出 API 开关**：`createEditor` 支持 `importEnabled` / `exportEnabled`（默认 `true`），新增 `setImportEnabled()` / `isImportEnabled()` / `setExportEnabled()` / `isExportEnabled()`；关闭导入时隐藏导入按钮且 `importFile` 返回 `false`，关闭导出时隐藏导出菜单并禁用浏览器下载方法；Web Component 增加 `import-enabled` / `export-enabled` 属性与对应方法，React 增加同名 props 与 ref 方法。
- **临时曲谱**：弥渡山歌作者由「笛小笛制」改为 `PHONK`。

## 17. 主题与语言功能 API 开关

- **明暗模式开关**：`createEditor` 新增 `themeEnabled`（默认 `true`），新增 `setThemeEnabled()` / `isThemeEnabled()`；关闭时隐藏主题切换按钮、忽略 `setTheme()` 与 localStorage 手动主题，实时跟随系统 `prefers-color-scheme`；重新开启恢复原配置/已存主题。
- **多国语言开关**：新增 `languageEnabled`（默认 `true`）与 `setLanguageEnabled()` / `isLanguageEnabled()`；关闭时隐藏语言切换按钮、忽略 `setLanguage()` 与 localStorage 手动语言，实时跟随浏览器/系统语言（监听 `languagechange`）；重新开启恢复原配置/已存语言。
- **封装同步**：`<duoscore-editor>` 新增 `theme-enabled` / `language-enabled` 属性及同名方法，`@duoscore/react` 新增 `themeEnabled` / `languageEnabled` props 与 ref 方法；中英文 API / 集成 / AI Agent 文档同步更新。

## 18. 落地页版本号与特性同步

- **版本号自动同步**：落地页头部版本徽标改为构建时读取 `@duoscore/editor` 的 `package.json` 版本号，后续发版无需手动修改，始终与 npm 发布版本一致。
- **全部特性上落地页**：特性卡片扩展为 12 张，覆盖双谱视图与印刷谱版式、键盘编辑与多选复制粘贴、音频时钟播放、外部音频/乐器同步与自动滚动、JSON/MusicXML/MIDI 导入与 JSON/MusicXML/MIDI/SVG/PNG/PDF 导出、倚音音级编辑、水印、只读模式、Web Component/React/API 开关、中英双语与明暗主题 API 开关及 MITNC-1.0 协议；首屏文案、Demo 说明与包描述同步更新。

## 19. 升号（♯ 变音记号）编辑

- **工具栏按钮**：工具栏新增 **升号 / Sharp** 按钮（`data-action="sharp"`），选中音符后点击可在当前音高与升高半音之间切换，简谱数字前显示 `#`（如 `#4`），五线谱同步显示临时升号；按钮通过 `aria-pressed` 反映升号状态，休止符或无有效音符时禁用。
- **快捷键**：谱面聚焦时按 `#`（Shift+3）切换当前音符升号，支持撤销/重做；只读模式下隐藏按钮并禁用快捷键。
- **提示与文档**：底部操作提示新增 `# 升号 / # sharp`，落地页 Demo 提示与特性说明、中英文 API / 入门 / AI Agent 文档及 `AGENTS.md` 同步更新。
- **发布**：npm 包版本升至 `0.2.1` 并发布全部 7 个 `@duoscore/*` 包。

## 20. 编辑器截图与 README 更新

- **编辑器截图**：`docs/assets/editor-demo.png` 更新为当前版本编辑器实拍：《弥渡山歌》简谱视图，展示新工具栏（升号、倚音音级下拉、导入/导出）、倚音、选中音符与歌词输入。
- **README 同步**：中英文 README 补充当前 `0.2.1` 全部能力（倚音与升号、六种格式导入导出、水印、外部音频同步、只读模式、API 开关、Web Component/React 属性与方法、示例曲目），更新快速开始示例、包职责、AI Agent 指引与当前进度说明，并加入 npm 版本徽章。

## 21. 五线谱输入法兼容

- **双输入法**：新增 `inputMethod: 'auto' | 'jianpu' | 'staff'`（默认 `auto` 跟随当前视图）。简谱输入法使用 `1`–`7` 音级；五线谱输入法使用 `C D E F G A B` 自然音名，按科学音高绝对映射（C4 = 60、D4 = 62 … B4 = 71），与 `1=X` 调号无关；`↑/↓` 调整八度，停止输入时自动采用当前音符八度。
- **快捷键冲突处理**：五线谱输入法下单独的 `G` 输入 G 音，`Shift+G` 或工具栏按钮切换倚音；简谱输入法保持 `G` 切换倚音。`0` 休止、`.` 附点、`#` 升号、`T` 连音、`L` 歌词、方向键、撤销重做、复制粘贴与循环等两者共用。
- **工具栏与 API**：工具栏新增**输入法**下拉（`data-action="input-method"`，选项 `自动 / 简谱 / 五线谱`），手动选择写入 `localStorage` 键 `duoscore.inputMethod`；编辑器新增 `setInputMethod(setting, { persist? })`、`getInputMethod()`、`getInputMethodSetting()`，并导出 `INPUT_METHOD_STORAGE_KEY`、`resolveInputMethod()` 等工具；`<duoscore-editor>` 新增 `input-method` 属性及同名方法，`@duoscore/react` 新增 `inputMethod` prop 与 ref 方法。
- **提示与文档**：底部操作提示随输入法切换为 `1–7 音符 … G 倚音` 或 `C D E F G A B 音符 … Shift+G 倚音`；落地页 Demo 说明与提示、中英文 API / 入门 / AI Agent / Web Component / React 文档、`AGENTS.md` 与 README 同步更新。
- **发布**：npm 包版本升至 `0.2.2` 并发布全部 7 个 `@duoscore/*` 包。

## 22. 输入音符提示音开关

- **输入反馈音**：输入音符（简谱 1–7 / 五线谱 C–B）以及改变音高（升号、八度）时，通过 `ScorePlayer.previewNote()` 播放短提示音；休止符不发声，不改变时间轴、光标或播放状态。默认开启。
- **开关与持久化**：工具栏新增**音效 / Sound**按钮（`data-action="input-sound"`，`aria-pressed` 反映状态），切换后写入 `localStorage` 键 `duoscore.inputSound`；新增 `inputSound` 配置项与 `setInputSound(enabled, { persist? })` / `isInputSoundEnabled()`，并导出 `INPUT_SOUND_STORAGE_KEY`、`getStoredInputSound()`、`setStoredInputSound()`。
- **封装同步**：`<duoscore-editor>` 新增 `input-sound` 属性与 `setInputSound()` / `isInputSoundEnabled()`；`@duoscore/react` 新增 `inputSound` prop 与 ref 方法；中英文 API / 集成 / 入门 / AI Agent 文档、`AGENTS.md`、README 与落地页特性说明同步更新。
- **发布**：npm 包版本升至 `0.2.3` 并发布全部 7 个 `@duoscore/*` 包。

## 23. 基础扩展 API 与 `Score.extensions` 规范

- **扩展数据规范**：`Score` / `Track` / `Note` 新增可选的 `extensions?: ExtensionMap`，按命名空间（`^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$`，最长 64）保存 `{ version, data, meta? }` 版本化记录；`data`/`meta` 限纯 JSON（拒绝函数、非有限数、类实例与循环引用）。新增 `validateExtensionMap`、`validateExtensionRecord`、`validateJson`、`isValidExtensionNamespace`、`getExtensionRecord`、`getExtensionData`、`setExtension`、`deleteExtension`、`listExtensionNamespaces`、`cloneExtensionMap`、`ExtensionFormatError`；校验、克隆、JSON 往返与编辑器撤销/复制粘贴均无损保留扩展数据，移调不修改扩展 payload。
- **渲染扩展钩子**：`RenderOptions.extensions?: RenderExtension[]`，`render(context)` 接收 `{ score, view, width, height, notes, measures, options, extension }`，返回 SVG 追加在 `.ds-extension-layer[data-extension]`；`renderWithLayout` 新增 `measures: MeasureBox[]`（含位置、systemIndex、startBeat/endBeat）；单个扩展渲染错误被隔离。
- **编辑器扩展 API**：`createEditor({ extensions: [EditorExtension] })`；`EditorExtension` 支持 `activate(api)` 生命周期与 `render(context)` 叠加层；`EditorExtensionApi` 提供 `updateScore(label, draft => …)`（可撤销/重做，只读模式禁用）、`executeCommand(command)`、`registerToolbarAction()`（`data-action="ext:<extensionId>:<actionId>"`）、`registerPanel()`（`[data-role="extension-panels"]`）、`addStyles()`、`getScore/getView/getSelection/getActiveNoteIndex/translate/refresh/onDispose`；新增 `extensionError` 事件与 `onExtensionError` 回调；扩展在首次渲染前激活并在 `destroy()` 时统一清理。
- **商业化边界与文档**：基础包保持 MITNC-1.0，扩展接口与数据规范作为公开基础能力；新增中英文《扩展机制与 `Score.extensions`》文档页与侧边栏入口，并同步 Core / Render / Editor API 文档、数据模型、`AGENTS.md` 与测试。

## 24. 插件市场与装饰音插件

- **基础能力补全**：新增 `EXTENSION_API_VERSION = 1`；编辑器新增运行时 `registerExtension()` / `unregisterExtension()` / `getExtensions()`；SVG / PNG / PDF 导出自动携带活动扩展的渲染叠加层，`SVGExportOptions` / `PDFExportOptions` 支持 `extensions`。
- **插件管理器 `@duoscore/plugins`**：插件 manifest / registry 校验、API 与编辑器版本兼容检查（`satisfiesVersionRange`）、SHA-256 完整性校验、动态 ESM 加载与 blob 校验导入、`createPluginManager`（`install` / `uninstall` / `restoreInstalled` / `fetchRegistry` / `destroy`，安装列表持久化到 `duoscore.marketplace.installed.v1`）。
- **官方插件 `@duoscore/plugin-ornaments`**：实现演奏法（断奏、保持音、重音、强重音）、装饰音（颤音、波音、回音）与连音线；工具栏按钮与面板支持单选/多选批量编辑；通过 `RenderExtension` 同时渲染五线谱与简谱；数据保存在 `note.extensions['duoscore.ornaments']`，支持撤销/重做与 JSON 保留。
- **插件市场站点**：新增独立 Vite + React 应用 `apps/marketplace`（部署于 `/marketplace/`），展示官方插件卡片、搜索、安装/卸载、路线图与可交互在线试用编辑器；落地页导航增加插件市场入口，`scripts/deploy.sh` 同时部署市场站点并纳入新包发布列表。
- **市场与主站语言 / 主题同步**：插件市场与落地页共用 `duoscore.lang` / `duoscore.theme` 本地存储键与系统默认解析（`resolveLanguage('auto')` / `resolveTheme('auto')`、`watchSystemTheme`），切换时写回同一偏好；两端均监听 `storage` 事件，跨标签页切换语言或明暗模式会实时同步，市场编辑器也随站点语言 / 主题更新。
- **文档站语言 / 主题同步**：文档站（VitePress）同样读取 `duoscore.lang` / `duoscore.theme`：主题在首屏脚本与挂载时应用，VitePress 外观切换写回 `duoscore.theme`；语言在加载时按已存偏好跳转到对应 `/docs/` 或 `/docs/zh/` 等价页面，语言菜单切换写回 `duoscore.lang`；主站或市场通过 `storage` 事件切换时文档站会实时切换主题并跳转到等价语言页面。
- **发布**：基础包与 `@duoscore/plugins` 版本升至 `0.3.0`，官方插件 `@duoscore/plugin-ornaments@0.1.0` 首次发布，共发布 9 个 `@duoscore/*` 包。

## 25. 网站 Logo 与 Favicon 更新

- 使用新的「五线谱 + 1 2 3 连音符」橙色圆角图标替换旧的高音谱号 `𝄞` 品牌标识。
- 落地页、文档站与插件市场统一部署 `favicon.ico`、`favicon-16/32/48/192/512.png`、`apple-touch-icon.png` 与 `site.webmanifest`，并更新各站 `<link rel="icon">` / `apple-touch-icon` / manifest 声明。
- 落地页头部与页脚、插件市场头部品牌图标改为新 logo 图片；文档站 VitePress logo 与 favicon 同步替换。

## 26. 落地页特性与 Demo 标题更新

- Demo 标题改为「写五线谱或简谱，框选一句，循环跟练。」/ “Write staff or jianpu. Drag a phrase. Loop it.”，说明文案补充五线谱输入法、输入音效与双输入法切换。
- 特性卡片新增「插件市场与 Open-core 扩展」（含跳转插件市场 CTA），并更新首屏介绍、双语/主题全站同步说明与相关特性文案。

## 27. 音高类记号与时值类记号插件

- **显式音高拼写（基础模型）**：`Note` 新增可选 `spelling?: { degree, accidental, octave }`，支持 `'' / '#' / 'b' / '##' / 'bb' / 'n'`；JSON 校验、克隆、移调（半音移调保持拼写、八度移调同步 octave）及五线谱/简谱渲染均支持，用于正确显示 `b3`、重升、还原号等拼写。
- **官方插件 `@duoscore/plugin-pitch`（`duoscore.pitch`）**：提供升号、降号、还原号、重升、重降与八度记号（`8va` / `8vb` / `15ma` / `15mb`），支持多选批量应用与清除；工具栏按钮 + 面板，中英文界面；扩展数据保存在 `note.extensions['duoscore.pitch']`，五线谱/简谱与导出同步渲染。
- **官方插件 `@duoscore/plugin-duration`（`duoscore.duration`）**：提供复附点（时值 ×1.75 与双附点渲染）、延长记号（fermata）、震音（1–3 道斜线）与延音线控制，支持多选批量应用与清除；工具栏按钮 + 面板，中英文界面；扩展数据保存在 `note.extensions['duoscore.duration']`，五线谱/简谱与导出同步渲染。
- **插件市场同步**：`apps/marketplace` 注册表现包含装饰音、音高类记号、时值类记号三个官方插件；落地页特性卡片、README、数据模型与扩展文档同步更新。
- **发布**：基础包与 `@duoscore/plugins` 版本升至 `0.3.1`；新增 `@duoscore/plugin-pitch@0.1.0`、`@duoscore/plugin-duration@0.1.0` 首次发布。
- **发布**：基础包与 `@duoscore/plugins` 版本升至 `0.3.2`（包含 `editor@0.3.2` 补发），官方插件 `@duoscore/plugin-ornaments@0.1.1`、`@duoscore/plugin-pitch@0.1.1`、`@duoscore/plugin-duration@0.1.1` 发布，共 11 个 `@duoscore/*` 包。
- **插件记号防遮挡**：当存在扩展叠加层时，简谱/五线谱自动增加行上下留白；`15mb` / `8vb` 等低八度记号移到歌词下方绘制并限制在行内，`8va` / 延长记号 / 装饰音 / 连线在简谱中改到音符上方留白区域，避免与歌词、八度点或相邻行重叠。

## 28. 插件记号播放生效

- **通用播放转换钩子**：`PlaybackEvent` 新增可选 `velocity`；`@duoscore/player` 新增 `PlaybackContext`、`PlaybackTransformer` 与 `applyPlaybackTransformers()`，在 `buildTimeline()` 生成基础事件后按顺序应用转换器，保留 `noteIndex` / `noteIndices` 以保证高亮、滚动、循环跟练对齐；异常或非法输出被隔离并回退到转换前事件；转换后的延长音（如延长记号）会扩展时间轴总时长。
- **`EditorExtension.playback`**：编辑器扩展可提供 `playback(events, context)` 转换器；`DuoScoreEditor` 自动把当前活动扩展传入 `ScorePlayer`，运行时注册/卸载时同步更新；新增 `performExtensions` 配置（默认 `true`）、`setPerformExtensions(enabled)` / `isPerformExtensionsEnabled()` 与工具栏**插件演奏 / Ext. playback**开关（存在播放类扩展时显示，只读模式也可切换）；`<duoscore-editor>` 新增 `perform-extensions` 属性与同名方法，React 新增 `performExtensions` prop 与 ref 方法。
- **官方插件演奏**：
  - `duoscore.ornaments`：断奏缩短时值、重音/强重音力度、保持音饱满时值、连音线连奏（少量重叠），颤音/波音/回音展开并按当前调号与临时变音/显式拼写选择上下辅助音；
  - `duoscore.pitch`：`8va` / `8vb` / `15ma` / `15mb` 播放时移高/移低八度（含倚音，限制在 MIDI 0–127）；
  - `duoscore.duration`：延长记号按 1.5 倍延长时值（末音可延长到时间轴末尾之后），震音按 1–3 道斜线展开为对应细分重复音。
- **MIDI 导出同步**：`exportMIDI(score, { playbackTransformers })` 按演奏事件（音高、时值、力度、倚音）写入 MIDI；编辑器 `exportMIDI()` / `exportScore('midi')` / 下载 MIDI 自动使用当前启用插件转换，MusicXML 仍保留记谱数据。
- **面板与元数据**：三个官方插件版本升至 `0.1.2`，manifest 增加 `playback` 能力与 `editor >=0.3.3` 兼容要求；基础包与 `@duoscore/plugins` 版本升至 `0.3.3`。
- **测试与文档**：新增播放器转换隔离/力度测试、编辑器运行时扩展播放与开关测试、三个插件播放测试、MIDI 转换导出测试（共 142 项单元测试）；同步扩展、Editor/IO/Embed/React API、Web Component、AI Agent 文档、`AGENTS.md`、中英文 README 与落地页特性文案。

## 29. 曲谱缩放

- **编辑器缩放**：工具栏新增缩放控件（`data-action="zoom-out"`、`data-action="zoom"` 下拉、`data-action="zoom-in"`），支持 50% / 75% / 100% / 125% / 150% / 175% / 200% 预设，也可通过 API 设置 0.5–2 的任意倍数；只读模式下同样可用。放大后保持原有排版比例并通过曲谱区域横向滚动查看，缩小后向左对齐；导出 SVG / PNG / PDF 尺寸不受影响。
- **API 与封装**：`createEditor({ zoom })`、`setZoom(zoom, { persist? })` / `getZoom()` / `getZoomPercent()`；新增 `ZOOM_STORAGE_KEY`（`duoscore.zoom`）、`ZOOM_STEPS`、`MIN_ZOOM` / `MAX_ZOOM`、`clampZoom()`、`stepZoom()`、`getStoredZoom()`、`setStoredZoom()`；`<duoscore-editor>` 新增 `zoom` 属性及 `setZoom()` / `getZoom()` / `getZoomPercent()`；`@duoscore/react` 新增 `zoom` prop 与 ref 方法。
- **快捷键与可访问性**：谱面聚焦时支持 Ctrl/⌘ + `+`/`=` 放大、`-` 缩小、`0` 重置到 100%；加减按钮在到达 50% / 200% 边界时禁用，缩放控件带中英文标签与 `aria-label`。
- **测试与文档**：新增编辑器、Web Component、React 缩放单元测试与落地页 E2E（工具栏放大、实际 SVG 尺寸增大、刷新后保持偏好与恢复 100%）；共 144 项单元测试 / 22 项 E2E。同步 Editor/Embed/React API、Web Component、AI Agent 文档、`AGENTS.md`、中英文 README 与落地页文案。基础包与 `@duoscore/plugins` 版本升至 `0.3.4`。
