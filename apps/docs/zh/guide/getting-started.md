# 快速开始

DuoScore 由一组小型 TypeScript 包组成，提供简谱 + 五线谱双谱视图的 Web 乐谱编辑器。本页用几分钟把一个可工作的编辑器放到页面上。

在线试用：[duoscore.codists.space](https://duoscore.codists.space)；npm 包：[npm · @duoscore/editor](https://www.npmjs.com/package/@duoscore/editor)。

可选水印：在编辑器配置中传入 `watermark`（或 `<duoscore-editor watermark="...">`），或调用 `editor.setWatermark(...)` / `editor.setWatermarkEnabled(false/true)` 开关水印。键盘输入支持两种输入法：**简谱输入法**按当前调号使用 `1`–`7` 音级，**五线谱输入法**使用音名 `C D E F G A B`（C4 = 60、D4 = 62 … B4 = 71）。`inputMethod: 'auto'`（默认）跟随当前视图——五线谱视图默认字母音名、简谱视图默认数字音级；可通过工具栏**输入法 / Input**下拉或 `editor.setInputMethod('auto' | 'jianpu' | 'staff')` 手动覆盖并记住选择。五线谱输入模式下单独的 `G` 输入 G 音，`Shift+G` 切换倚音。输入音符的提示音默认开启（`inputSound: true`），可通过工具栏**音效 / Sound**按钮或 `editor.setInputSound(false)` 关闭（写入 `duoscore.inputSound`）。升号（♯ 变音记号）可在编辑器中选中音符后点击**升号 / Sharp**按钮或按 `#` 快捷键切换（例如 `4` → `#4`、`C` → `#C`），简谱数字前会显示 `#`，五线谱同步显示升号。倚音（和弦音记号）可在编辑器中选中音符后点击**倚音 / Grace**按钮或按 `G` 快捷键添加/移除，并通过音级下拉选择 `无 / 1–7`（可选择 2、3、4 等音级），也可通过 `note.grace = { pitch }` 写入数据。工具栏“导入”按钮支持 `.json`、`.musicxml`/`.xml`、`.mid`/`.midi`；可通过配置 `importEnabled` / `exportEnabled`（或 Web Component 属性 `import-enabled` / `export-enabled`）以及运行时 `setImportEnabled()` / `setExportEnabled()` 开关导入导出功能。设置 `themeEnabled: false` / `languageEnabled: false` 会隐藏对应切换按钮，并分别自动跟随系统明暗模式与浏览器/系统语言。外部音频或乐器时钟播放时，可调用 `editor.attachAudioElement(audio)` 或 `editor.setExternalPlayhead({ beat })`，乐谱会自动高亮当前音符并滚动跟随（`followPlayback` 默认开启）。

## 安装

```bash
# pnpm（Bun / npm 同样可用）
pnpm add @duoscore/editor @duoscore/core
```

零构建嵌入可直接使用 CDN 单文件产物：

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
```

## 创建编辑器

```ts
import { createEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const editor = createEditor({
  container: document.querySelector('#score')!,
  score: createDemoScore(),
  view: 'jianpu', // 'jianpu' | 'staff'
  lang: 'auto', // 'auto' | 'en' | 'zh'
  theme: 'auto', // 'auto' | 'light' | 'dark'
});

editor.on('change', (score) => {
  localStorage.setItem('my-score', JSON.stringify(score));
});

editor.play();
```

编辑器会在 `container` 内渲染完整工具栏与谱面，只注入带 `.ds-` 前缀的样式，不依赖 React、Vue 等框架。

## 键盘操作

点击谱面获得焦点：

| 按键                                     | 作用                                                     |
| ---------------------------------------- | -------------------------------------------------------- |
| `1`–`7`                                  | 按当前调号输入音级                                       |
| `0`                                      | 输入休止符                                               |
| `.`                                      | 给当前音符加/去附点；无当前音符时作用于下一个输入        |
| `←` / `→`                                | 移动输入光标                                             |
| `↑` / `↓`                                | 当前音符升高/降低八度（与工具栏**高音 / 低音**按钮相同） |
| `-` / `=`                                | 下一个音符时值变短/变长（四分→八分→十六分…）             |
| `Backspace` / `Delete`                   | 删除当前音符 / 后方音符，或删除选区                      |
| `T`                                      | 切换当前音符连音线                                       |
| `L`                                      | 聚焦歌词输入框（`Enter` 提交并跳到下一个音符）           |
| `空格`                                   | 播放 / 暂停                                              |
| `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`         | 撤销 / 重做                                              |
| `Ctrl/Cmd+C`、`Ctrl/Cmd+V`、`Ctrl/Cmd+A` | 复制选区或当前音符、在光标处粘贴、全选                   |
| `Shift` + 点击 / `Shift` + `←` `→`       | 从锚点开始连续选择多个音符                               |
| `Ctrl/Cmd` + 点击                        | 逐个加选/减选音符（不连续多选）                          |

点击某个音符可将其设为当前音符（输入数字后新音符也会自动成为当前音符），然后按 `↑` / `↓` 或点击工具栏的**高音 / 低音**按钮即可增加或减少八度点。每次只移动当前音符一个八度，并同步后续输入音符的八度；休止符无法调整。工具栏的 `♯↓` / `♯↑` 则是整曲移调半音。

在音符上拖动可框选循环区间；双击音符可选中整小节；按住 `Shift` 点击（或 `Shift+←/→`）连续选择一段音符；按住 `Ctrl/Cmd` 逐个点击可加选或减选不连续的多个音符。使用工具栏的**复制 / 粘贴**按钮或 `Ctrl/Cmd+C`、`Ctrl/Cmd+V` 可复制粘贴整个选区（保留歌词、连音线与时值）；按 `Delete`/`Backspace` 一次删除所有选中音符并可撤销；按 `Escape` 清除选区。

工具栏第一行的**歌曲名称**与**作者**输入框用于编辑 `score.title` 与 `score.composer`，输入时实时更新谱面标题和署名，支持撤销/重做，只读模式下隐藏；也可以通过 `editor.setTitle(...)` / `editor.setComposer(...)` 以代码设置。

工具栏的**导出…**下拉（只读模式下同样可用）可下载 JSON、MusicXML、MIDI、SVG、PNG 或 PDF；代码中可调用 `editor.exportJSON()` / `editor.exportMusicXML()` / `editor.exportMIDI()` / `editor.exportSVG()` / `editor.exportPNG()` / `editor.exportPDF()` 或使用 `@duoscore/io`。集成时设置 `readonly: true`（或 `<duoscore-editor readonly>`）即可进入只读模式：编辑控件隐藏，播放、点击跳转与拖选循环仍然可用。

## 作为 Web Component 使用

```html
<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>

<script>
  const el = document.querySelector('duoscore-editor');
  el.addEventListener('change', (event) => save(event.detail.score));
  el.addEventListener('selectionChange', (event) => {
    console.log('循环选区', event.detail.selection);
  });

  el.setLoopRange(8, 16);
  el.play();
</script>
```

## 包一览

| 包                 | 职责                                                   |
| ------------------ | ------------------------------------------------------ |
| `@duoscore/core`   | 数据模型、Command、历史栈、时值、音高映射、JSON 序列化 |
| `@duoscore/render` | 简谱与五线谱纯函数 SVG 渲染、主题 token                |
| `@duoscore/player` | AudioContext 调度器、Web Audio 合成音、循环与变速      |
| `@duoscore/editor` | 框架无关的交互编辑器、i18n 与主题工具                  |
| `@duoscore/io`     | JSON 与 MusicXML 导入导出                              |
| `@duoscore/embed`  | `<duoscore-editor>` Web Component 与 CDN IIFE 单文件   |
| `@duoscore/react`  | React 绑定组件                                         |

## 下一步

- 阅读[架构说明](./architecture)理解包边界。
- 了解双视图共享的[数据模型](./data-model)。
- 查看 [编辑器 API](../api/editor) 或选择集成指南。
