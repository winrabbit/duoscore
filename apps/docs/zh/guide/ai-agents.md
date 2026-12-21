# AI Agent 指南

DuoScore 面向 AI coding agent 的设计原则是：**优先当库使用，其次才是操作界面**。Agent 可以完全不碰 DOM 就完成乐谱的生成、编辑、校验、渲染与导出；需要交互界面时，也可以通过一组稳定 API 挂载并驱动真正的编辑器。

> 协议说明：DuoScore 采用 [MIT + NO CLAUDE License（MITNC-1.0）](https://github.com/the-shop/mitnc) 源码可用协议；Anthropic, PBC 及其关联方、Claude / Claude Code、相关爬虫、模型与训练/评估管线属于排除方。完整条款见 [LICENSE](https://github.com/winrabbit/duoscore/blob/main/LICENSE)。

仓库根目录的 [`AGENTS.md`](https://github.com/winrabbit/duoscore/blob/main/AGENTS.md) 是给 coding agent 的指令文件，集成前先让 Agent 阅读它。

## 选择正确的接入层

| Agent 任务                                 | 使用                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| 生成、修改、校验、移调或分析乐谱数据       | `@duoscore/core` + `@duoscore/io`                                            |
| 不需要浏览器，直接渲染五线谱/简谱 SVG      | `@duoscore/render`                                                           |
| 在 HTML 页面嵌入交互式编辑器               | `@duoscore/embed` 的 `<duoscore-editor>`（一条 script 标签）                 |
| 在 React / Vue / 原生 JS 中挂载编辑器      | `@duoscore/editor` 的 `createEditor`，或 `@duoscore/react` 的 `<DuoScore />` |
| 自动化真实界面（Playwright、浏览器 Agent） | `data-action` 选择器 + 元素 / 编辑器公开 API                                 |

纯数据或纯渲染任务不要启动浏览器：`@duoscore/core`、`@duoscore/render`、`@duoscore/io` 均可无头运行。PDF 导出需要浏览器 Canvas，MusicXML 导入需要 `DOMParser`。

## Agent 行为约定

1. **以 `Score` JSON 为唯一数据源。** 不要通过解析渲染后的 SVG 或手改 `.ds-*` DOM 来改音符，应使用公开方法或 core command。
2. **精确编辑优先调用 API。** 使用 `loadScore`、`setTitle`、`setComposer`、`setLoopRange`、`setView` 等；只有在验证真实用户交互时才模拟点击或键盘。
3. **显式配置。** 自动化场景请传 `view: 'staff' | 'jianpu'`、`lang: 'en' | 'zh'`、`theme: 'light' | 'dark'`，不要使用 `'auto'`；编辑器会把偏好持久化到 `localStorage`（`duoscore.view`、`duoscore.lang`、`duoscore.theme`），可能影响下一次运行。
4. **等待挂载完成。** 使用 `<duoscore-editor>` 时先等待 `.ds-root` 出现（原始 DOM 需通过 `el.shadowRoot` 查询；Playwright CSS 选择器可以穿透 open Shadow DOM）。
5. **每次修改后校验状态**：读取 `getScore()`、`exportJSON()` 或监听 `change` 事件。
6. **清理实例**：编程式创建的编辑器在卸载时调用 `editor.destroy()`。

## 乐谱数据单位

```ts
interface Score {
  key: number; // 相对 C 的半音偏移：0 = 1=C，7 = 1=G
  timeSignature: [number, number];
  tempo: number; // BPM，以四分音符为一拍
  tracks: Array<{ name: string; notes: Note[] }>;
  title?: string;
  composer?: string;
}

interface Note {
  pitch: number; // MIDI 音高，60 = C4，休止符 REST = -1
  duration: number; // 四分音符 = 1，八分音符 = 0.5，附点四分音符 = 1.5
  lyric?: string;
  tie?: boolean; // 连音线标记写在连音对的前一个音符上
}
```

小节线、减时线与五线谱间距都由时值与 `timeSignature` 推导，不要存入数据；连音线可跨多个同音高音符连续生效。

## 无头生成示例

```ts
import { createEmptyScore, createNote, createRest, scoreToJSON } from '@duoscore/core';
import { render } from '@duoscore/render';
import { exportMIDI, exportMusicXML, exportSVG } from '@duoscore/io';

const score = createEmptyScore({
  title: 'Agent 草稿',
  composer: 'AI agent',
  key: 0, // 1=C
  timeSignature: [4, 4],
  tempo: 108,
  tracks: [
    {
      name: 'Melody',
      notes: [
        createNote(60, 1, { lyric: 'Do' }),
        createNote(62, 1, { lyric: 'Re' }),
        createNote(64, 1.5, { lyric: 'Mi' }),
        createNote(64, 0.5, { tie: true }),
        createNote(64, 1),
        createRest(1),
      ],
    },
  ],
});

const jianpuSvg = render(score, 'jianpu', { width: 900 });
const staffSvg = render(score, 'staff', { width: 900 });
const json = scoreToJSON(score);
const musicXml = exportMusicXML(score);
const midi = exportMIDI(score);
const svg = exportSVG(score, { view: 'jianpu', theme: 'light' });
```

`@duoscore/core` 常用辅助函数：`buildDemoScore(key, degrees)` 用简谱音级快速构造乐谱；`validateScore` / `scoreFromJSON` 校验输入；`transposeScore` 移调；`pitchFromDegree` / `degreeFromPitch` 在 MIDI 与音级之间换算。

## 交互式编辑器 API

### Web Component（一行脚本接入）

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
<duoscore-editor id="editor" view="staff" lang="en" theme="light"></duoscore-editor>
```

```js
const el = document.querySelector('#editor');
await customElements.whenDefined('duoscore-editor');
el.loadScore(score); // Score 对象或 JSON 字符串
el.setTitle('Agent 草稿');
el.setLoopRange(0, 4); // 音符下标区间 [0, 4)
el.play();

const current = el.getScore();
const json = el.exportJSON();
const midi = el.exportMIDI();
const pdf = await el.exportPDF(); // 仅浏览器

el.addEventListener('change', (event) => {
  save(event.detail.score);
});
```

属性：`view`、`lang`、`theme`、`readonly`、`src`、`rate`、`shadow`、`width`、`autofocus`。

方法：`loadScore`、`getScore`、`importFile`、`setTitle`、`setComposer`、`setWatermark`、`setWatermarkEnabled`、`getWatermark`、`isWatermarkEnabled`、`setImportEnabled`、`isImportEnabled`、`setExportEnabled`、`isExportEnabled`、`setThemeEnabled`、`isThemeEnabled`、`setLanguageEnabled`、`isLanguageEnabled`、`setExternalPlayhead`、`attachAudioElement`、`detachAudioElement`、`setFollowPlayback`、`scrollToNote`、`exportScore`、`exportJSON`、`exportMusicXML`、`exportMIDI`、`exportSVG`、`exportPNG`、`exportPDF`、`downloadScore`、`downloadSVG`、`downloadPNG`、`downloadPDF`、`play`、`pause`、`stop`、`togglePlay`、`setLoopRange`、`clearLoop`、`getLoop`、`setSelection`、`getSelection`、`clearSelection`、`setView`、`getView`、`setInputMethod`、`getInputMethod`、`getInputMethodSetting`、`setInputSound`、`isInputSoundEnabled`、`setLanguage`、`setTheme`、`setReadonly`、`setRate`、`undo`、`redo`、`getPlayer`、`getEditor`、`reload`。

事件（冒泡 `CustomEvent`）：`change`、`selectionChange`、`loopChange`、`playStateChange`、`play`、`pause`、`stop`、`end`、`loop`、`playhead`、`cursorChange`、`viewChange`、`themeChange`、`languageChange`、`rateChange`。

完整说明见 [Web Component 集成](../integrations/web-component) 与 [`@duoscore/embed` API](../api/embed)。

### `createEditor`

```ts
import { createEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const editor = createEditor({
  container: document.querySelector('#score')!,
  score: createDemoScore(),
  view: 'staff',
  lang: 'en',
  theme: 'light',
  onChange: (score) => save(score),
});

editor.setLoopRange(0, 4);
editor.setTitle('Agent 草稿');
const score = editor.getScore();
editor.destroy();
```

`editor.on('change', (score) => ...)` 订阅事件并返回取消订阅函数。完整方法见 [`@duoscore/editor` API](../api/editor)。

## 浏览器自动化约定

当浏览器 Agent 必须操作真实界面时：

- **选择器**：挂载根 `.ds-root`、工具栏 `.ds-toolbar`、谱面 `.ds-score`。
- **工具栏动作**：`[data-action="play"]`、`stop`、`loop`、`rate`、`key`、`time`、`tempo`、`duration`、`dot`、`rest`、`tie`、`sharp`（切换升号变音记号）、`octave-down`、`octave-up`、`undo`、`redo`、`copy`、`paste`、`delete`、`transpose-down`、`transpose-up`、`title`、`composer`、`lyric`、`export`、`import`、`import-file`（隐藏文件选择框）、`grace`（切换倚音）、`grace-degree`（选择 `无` / `1`–`7`）、`input-method`（选择 `auto` / `jianpu` / `staff`）、`input-sound`（切换输入音符提示音）、`perform-extensions`（切换插件演奏记号）、`zoom`（选择 `0.5`–`2`）、`zoom-in`、`zoom-out`、`view-jianpu`、`view-staff`、`theme`、`lang`。
- **音符**：`[data-note-index="N"] .ds-note-hit` 用于点击或拖选；活跃音符带 `.is-active`，正在播放的音符带 `.is-playing`。
- **键盘**（聚焦 `.ds-score`；输入法默认跟随视图）：**简谱输入法**下 `1`–`7` 输入音级、`G` 切换倚音；**五线谱输入法**下 `C D E F G A B` 输入自然音（C4 = 60；单独的 `G` 输入 G 音，`Shift+G` 切换倚音）。两种输入法均支持 `0` 休止、`.` 附点、`#` 切换升号（♯ 变音记号）、`←`/`→` 移动光标、`↑`/`↓` 八度、`-`/`=` 时值、`T` 连音、`L` 歌词输入、`Space` 播放/暂停、`Backspace`/`Delete` 删除、`Ctrl/Cmd+Z` 撤销、`Ctrl/Cmd+Shift+Z` 或 `Ctrl/Cmd+Y` 重做、`Ctrl/Cmd+C`/`V` 复制粘贴、`Ctrl/Cmd+A` 全选、`Escape` 清空选区。
- **只读模式**（`readonly` 属性或 `readonly: true`）隐藏编辑控件并忽略编辑按键，但保留播放、点击定位与拖选循环。

```ts
// Playwright 示例（CSS 选择器可穿透 open Shadow DOM）
const host = page.locator('duoscore-editor');
await host.locator('.ds-root').waitFor();
await host.locator('[data-action="view-jianpu"]').click();
await host.locator('.ds-score').focus();
await page.keyboard.press('3');
await expect(host.locator('[data-note-index]')).toHaveCount(31);
const score = await host.evaluate((el: any) => el.getScore());
```

## 可直接粘贴给 coding agent 的提示词

```text
You are integrating DuoScore. Read AGENTS.md first and respect its rules.
Use @duoscore/core for score data, @duoscore/io for JSON/MusicXML/MIDI/PDF,
and @duoscore/editor or <duoscore-editor> for the interactive UI.
Treat the Score JSON as the source of truth; do not scrape or edit rendered SVG/DOM.
Prefer loadScore/getScore/export* APIs over synthetic clicks, set view/lang/theme
explicitly, and verify state with getScore() or the change event.
```
