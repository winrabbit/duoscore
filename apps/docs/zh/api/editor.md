# @duoscore/editor

框架无关的交互编辑器：工具栏、键盘/指针输入、选区循环、i18n 与主题处理齐备，仅注入带 `.ds-` 前缀的样式。

```ts
import { createEditor, DuoScoreEditor } from '@duoscore/editor';

const editor = createEditor({
  container: document.querySelector('#score')!,
  score, // Score 对象或 JSON 字符串；默认空谱
  view: 'auto', // 'auto' | 'jianpu' | 'staff'（auto：读取已存偏好，默认五线谱）
  inputMethod: 'auto', // 'auto' 跟随视图 | 'jianpu'（1–7）| 'staff'（C D E F G A B，C4 = 60）
  inputSound: true, // 输入音符或改变音高时播放短提示音
  performExtensions: true, // 播放时应用插件演奏记号（装饰音、八度、延长、震音）
  zoom: 1, // 曲谱缩放 0.5–2（1 = 100%；工具栏下拉与 −/+ 会写入 duoscore.zoom）
  lang: 'auto', // 'auto' | 'en' | 'zh' | 自定义语言码
  theme: 'auto', // 'auto' | 'light' | 'dark'
  readonly: false, // 只读：隐藏编辑 UI，保留播放与选区循环
  shadow: false, // true 时挂载到 Shadow DOM
  width: 900, // 尚未测量布局时的回退宽度
  rate: 1, // 播放速度
  autofocus: false, // 挂载后聚焦谱面
  followPlayback: true, // 播放时自动滚动，保持当前/正在播放音符可见
  importEnabled: true, // 显示导入按钮并允许 importFile()
  exportEnabled: true, // 显示导出菜单并允许浏览器下载
  themeEnabled: true, // false：隐藏主题切换并始终跟随系统明暗模式
  languageEnabled: true, // false：隐藏语言切换并始终跟随浏览器/系统语言
  watermark: { text: '内部草稿', enabled: true }, // 可选：字符串、配置对象或 null/false
  // watermark: '内部草稿', // 字符串简写
  // watermark: { text: '内部草稿', enabled: false, opacity: 0.12, fontSize: 32, angle: -28 },
  extensions: [], // 可选 EditorExtension[]（工具栏动作、面板、渲染叠加层、命令）
  catalogs: undefined, // 额外语言包 { lang: { key: text } }
  onChange: (score) => {},
  onSelectionChange: (selection) => {},
  onPlayStateChange: (playing) => {},
  onThemeChange: (theme) => {},
  onLanguageChange: (lang) => {},
});
```

## 方法

### 乐谱与视图

| 方法                                                                                                 | 说明                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `loadScore(input)`                                                                                   | 校验并加载乐谱，重置光标/选区/历史/播放并派发 `change`                                                                                   |
| `getScore()`                                                                                         | 返回当前乐谱深拷贝                                                                                                                       |
| `setTitle(title)`                                                                                    | 修改歌曲名称（`score.title`，空字符串清除）；可撤销并实时预览在谱面标题处                                                                |
| `setComposer(composer)`                                                                              | 修改作者/作曲署名（`score.composer`，空字符串清除）；可撤销                                                                              |
| `exportScore(format, options?)`                                                                      | 序列化：`'json'`/`'musicxml'`/`'svg'` 字符串、`'midi'` `Uint8Array`、`'png'`/`'pdf'` `Promise<Uint8Array>`                               |
| `exportJSON()` / `exportMusicXML()` / `exportMIDI()` / `exportSVG()` / `exportPNG()` / `exportPDF()` | 按格式导出；SVG/PNG/PDF 使用当前视图（PNG/PDF 经 Canvas 栅格化）                                                                         |
| `downloadScore(format, options?)`                                                                    | 触发浏览器下载（`json` / `musicxml` / `midi` / `svg` / `png` / `pdf`），只读模式同样可用                                                 |
| `downloadSVG()` / `downloadPNG()` / `downloadPDF()`                                                  | 按当前视图下载对应格式的便捷方法                                                                                                         |
| `setView(view, { persist? })` / `getView()`                                                          | `'jianpu'` ⇄ `'staff'` 切换，光标与选区下标保持不变；点击工具栏会写入 `duoscore.view`                                                    |
| `setViewSetting(setting)`                                                                            | 按 `'auto'` 或显式设置重新解析视图（见 `resolveView`）                                                                                   |
| `setInputMethod(setting, { persist? })` / `getInputMethod()`                                         | 设置输入法：`'auto'` 跟随视图，`'jianpu'` 使用 `1`–`7`，`'staff'` 使用 `C D E F G A B`；工具栏选择会写入 `duoscore.inputMethod`          |
| `getInputMethodSetting()`                                                                            | 读取配置的输入法设置（`'auto'` / `'jianpu'` / `'staff'`）                                                                                |
| `setInputSound(enabled, { persist? })` / `isInputSoundEnabled()`                                     | 开启/关闭输入音符提示音；工具栏切换会写入 `duoscore.inputSound`（默认 `true`）                                                           |
| `setPerformExtensions(enabled)` / `isPerformExtensionsEnabled()`                                     | 播放时是否应用插件的 `playback()` 演奏转换（默认 `true`）；存在播放类扩展时工具栏显示**插件演奏**开关                                    |
| `setZoom(zoom, { persist? })` / `getZoom()` / `getZoomPercent()`                                     | 缩放编辑器中的曲谱显示（`0.5`–`2`，`1` = 100%；支持 Ctrl/⌘ +/−/0 快捷键）；工具栏操作会写入 `duoscore.zoom`；不影响 SVG/PNG/PDF 导出尺寸 |
| `setReadonly(bool)` / `isReadonly()`                                                                 | 动态切换只读                                                                                                                             |

### 配置

| 方法                                                  | 说明                                                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `setLanguage(setting)` / `getLanguage()`              | 显式语言强制生效并隐藏语言按钮；`'auto'` 走记忆/浏览器检测                                                   |
| `setTheme(setting)` / `getTheme()`                    | 显式主题强制生效；`'auto'` 走记忆/系统主题                                                                   |
| `setWatermark(watermark)`                             | 设置/清除水印：字符串、`{ text, enabled?, opacity?, fontSize?, angle?, color? }` 或 `null`                   |
| `setWatermarkEnabled(enabled)`                        | 显示/隐藏已配置的水印，不丢失水印文本与样式                                                                  |
| `getWatermark()` / `isWatermarkEnabled()`             | 读取当前水印配置（含 `enabled` 状态）以及当前是否可见                                                        |
| `setRate(rate)` / `getRate()`                         | 播放速度与下拉框同步                                                                                         |
| `setThemeEnabled(enabled)` / `isThemeEnabled()`       | 显示/启用主题切换；关闭时隐藏按钮并始终跟随系统 `prefers-color-scheme`，忽略已存/手动主题设置（默认 `true`） |
| `setLanguageEnabled(enabled)` / `isLanguageEnabled()` | 显示/启用语言切换；关闭时隐藏按钮并始终跟随浏览器/系统语言，忽略已存/手动语言设置（默认 `true`）             |
| `focusScore()`                                        | 让谱面获得键盘焦点                                                                                           |
| `getPlayer()`                                         | 获取底层 `ScorePlayer`                                                                                       |
| `setFollowPlayback(enabled)` / `isFollowPlayback()`   | 开启/关闭自动滚动跟随当前播放音符（默认 `true`）                                                             |
| `importFile(file)`                                    | 导入本地 `.json` / `.musicxml` / `.xml` / `.mid` / `.midi` 文件并加载，返回 `Promise<boolean>`               |
| `setImportEnabled(enabled)` / `isImportEnabled()`     | 显示/隐藏导入按钮并启用/禁用 `importFile()`（默认 `true`）                                                   |
| `setExportEnabled(enabled)` / `isExportEnabled()`     | 显示/隐藏导出菜单并启用/禁用浏览器下载方法（默认 `true`）                                                    |
| `scrollToNote(noteIndex, behavior?)`                  | 将指定音符滚动到可视区域（默认 `'smooth'`，可选 `'auto'`）                                                   |
| `setExternalPlayhead(state, options?)`                | 外部音源驱动高亮/滚动：`{ beat }`、`{ seconds }`、`{ noteIndex }`、`{ playing: false }` 或 `null`            |
| `attachAudioElement(media, options?)`                 | 绑定 `<audio>` / `<video>`，按 `currentTime` 自动高亮并滚动；返回解绑函数                                    |
| `detachAudioElement()`                                | 解绑当前外部媒体元素                                                                                         |

编辑器扩展可以注册工具栏动作、面板与样式，通过 `render(context)` 渲染 SVG 叠加层，并通过 `api.updateScore()` / `api.executeCommand()` 以可撤销方式修改乐谱。运行时方法 `registerExtension(extension)`（返回幂等卸载函数）、`unregisterExtension(id)`、`getExtensions()` 可在不重建编辑器的情况下添加/移除扩展；活动扩展的渲染叠加层会自动包含在 SVG/PNG/PDF 导出中。扩展数据保存在 `Score.extensions` / `Track.extensions` / `Note.extensions`；完整 API、插件管理器与数据规范见[扩展机制与 `Score.extensions`](../guide/extensions)。扩展错误会派发 `extensionError`（`{ extensionId, phase, error }`）并调用 `onExtensionError`。

### 播放控制

`play(fromNoteIndex?)`、`pause()`、`stop()`、`togglePlay()`、`playFromNote(index)`。

### 选区与循环

| 方法                                           | 说明                                                    |
| ---------------------------------------------- | ------------------------------------------------------- |
| `setLoopRange(start, end)`                     | 选中 `[start, end)` 并开启循环                          |
| `clearLoop()`                                  | 关闭循环但保留选区高亮                                  |
| `getLoop()`                                    | `{ start, end } \| null`                                |
| `getSelection()` / `setSelection(sel \| null)` | 读写 `{ trackIndex, start, end }`，设置选区同时开启循环 |
| `clearSelection()`                             | 清除选区与循环                                          |

### 历史与生命周期

`undo()`、`redo()`；`destroy()` 停止播放、清理监听与观察器并移除 DOM / Shadow 样式。

## 事件

```ts
const off = editor.on('change', (score) => save(score));
off();

editor.on('selectionChange', (selection) => {});
editor.on('play', () => {});
editor.on('pause', () => {});
editor.on('stop', () => {});
editor.on('end', () => {});
editor.on('loop', (iteration) => {});
editor.on('playStateChange', (playing) => {});
editor.on('loopChange', (range) => {});
editor.on('viewChange', (view) => {});
editor.on('themeChange', (theme) => {});
editor.on('languageChange', (lang) => {});
editor.on('cursorChange', (cursor) => {}); // 编辑光标插入位置
editor.on('playhead', (noteIndex) => {}); // 播放音符下标 | null
editor.on('rateChange', (rate) => {});
```

配置项中的回调（`onChange` 等）与 `on(...)` 监听会同时触发。

## 外部音频 / 乐音源同步

当外部乐器音源或伴奏音频独立播放时，可通过 `attachAudioElement` 或 `setExternalPlayhead` 驱动乐谱自动标注与滚动：

```ts
const audio = document.querySelector('audio')!;
const detach = editor.attachAudioElement(audio, {
  offsetSeconds: 1.5, // 可选：音频中对应乐谱第 0 拍的秒数
  tempo: 96, // 可选：外部速度（BPM），默认使用 score.tempo
});

detach(); // 解绑并清除高亮

// 或由自定义时钟 / 外部音源主动推送位置：
editor.setExternalPlayhead({ beat: 12.5 });
editor.setExternalPlayhead({ seconds: 8.4 });
editor.setExternalPlayhead({ noteIndex: 4 });
editor.setExternalPlayhead({ playing: false }); // 暂停/结束 → 清除高亮

editor.setFollowPlayback(false); // 关闭自动滚动
editor.scrollToNote(4, 'smooth'); // 手动滚动到指定音符
```

- 对应音符会加上 `.is-playing` 高亮并派发 `playhead` 事件；`followPlayback`（默认 `true`）仅在音符变化时以 `block: 'nearest'` 滚动到可视区域。
- 外部音频开始播放会暂停内部 `ScorePlayer`；点击编辑器播放/切换播放会暂停已绑定的外部媒体。
- `attachAudioElement` 监听 `play` / `pause` / `ended` / `seeked`，播放期间用 `requestAnimationFrame` 持续同步；卸载时请调用返回的清理函数或 `detachAudioElement()`。

## 编辑行为

### 键盘快捷键（谱面聚焦时）

输入法默认为 `auto`，跟随当前视图：**五线谱**视图使用字母音名 `C D E F G A B`，**简谱**视图使用音级 `1`–`7`。可通过工具栏 **输入法 / Input** 下拉（`自动` / `简谱` / `五线谱`，写入 `duoscore.inputMethod`）或 `setInputMethod()` 在任意视图下手动覆盖。

| 按键                                           | 作用                                                                                                                                   |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `1`–`7`                                        | 简谱输入法：按当前调号输入音级                                                                                                         |
| `C D E F G A B`                                | 五线谱输入法：按音名输入自然音（`C4 = 60`、`D4 = 62` … `B4 = 71`）；八度跟随 `↑` / `↓` 与当前音符                                      |
| `0`                                            | 输入休止符                                                                                                                             |
| `.`                                            | 当前音符附点开关；无当前音符时切换下次输入附点                                                                                         |
| `←` / `→`                                      | 移动插入光标                                                                                                                           |
| `↑` / `↓`                                      | 当前音符升降八度并同步输入八度；与工具栏**高音 / 低音**按钮作用相同（无有效音符时按钮禁用）                                            |
| `-` / `_` 与 `=` / `+`                         | 后续输入音符时值变短/变长（全→二分→四分→八分→十六分）                                                                                  |
| `Backspace`                                    | 删除选区，否则删除光标前音符                                                                                                           |
| `Delete`                                       | 删除选区，否则删除光标处音符                                                                                                           |
| `T`                                            | 切换当前音符连音线                                                                                                                     |
| `#`                                            | 切换当前音符的升号（♯ 变音记号）；音高升降一个半音，并在简谱数字前与五线谱上显示 `#`                                                   |
| `G`                                            | 简谱输入法：使用所选倚音音级为当前音符添加/移除倚音（和弦音记号）；五线谱输入法下用 `Shift+G` 或工具栏（因为单独的 `G` 用于输入 G 音） |
| `L`                                            | 聚焦歌词输入；`Enter` 提交并移至下一音符，`Escape` 返回谱面                                                                            |
| `空格`                                         | 播放 / 暂停                                                                                                                            |
| `Escape`                                       | 清除选区                                                                                                                               |
| `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`、`Ctrl/Cmd+Y` | 撤销 / 重做                                                                                                                            |
| `Ctrl/Cmd+C`、`Ctrl/Cmd+V`、`Ctrl/Cmd+A`       | 复制、粘贴、全选（开启循环）                                                                                                           |

只读模式下禁用编辑快捷键；播放快捷键、点击跳转与拖选循环仍可用。

### 指针交互

- **点击音符**：播放器跳到该音符；编辑模式下设为当前音符（光标 = 下标 + 1）。
- **在音符上拖动**：框选区间并开启循环（派发 `selectionChange`、`loopChange`），只读模式同样可用。
- **Shift + 点击 / Shift + ←→**：从锚点连续选择多个音符；**Ctrl/Cmd + 点击**：逐个加选/减选（不连续选区以 `selection.indices` 保存，此时循环按钮禁用）。
- **复制 / 粘贴**：工具栏按钮或 `Ctrl/Cmd+C`、`Ctrl/Cmd+V` 复制选区或当前音符（含歌词、连音线与时值）并在光标处插入；`Delete`/`Backspace` 删除整个选区且可一步撤销；`getSelectedIndices()` 返回选中音符下标列表。
- **双击音符**：选中所在整小节用于循环。
- **点击谱面空白**：清除选区。
- **工具栏**：第一行是**歌曲名称**与**作者**输入框，对应 `score.title` / `score.composer`，输入实时更新谱面标题与署名，连续输入合并为一步撤销，失焦时自动去首尾空格，只读模式下隐藏。下方依次为播放/暂停、停止、循环、速度（0.5×–2×）、调号（`1=C` 起）、拍号、速度 BPM、下一个音符时值、附点、休止、连音线、升号（♯）、倚音（和弦音记号）及音级下拉（`无` / `1`–`7`）、撤销/重做、复制/粘贴/删除、升降半音、歌词输入、导入（JSON/MusicXML/MIDI）、输入法下拉（`自动` / `简谱` / `五线谱`）、输入音效开关（`音效`，`aria-pressed` 反映是否开启）、视图切换、主题切换（auto 时）、语言切换（auto 时）。开启音效时，输入音符或改变音高（升号/八度）会通过 `ScorePlayer.previewNote()` 播放短提示音；休止符不发声。底部操作提示会随输入法切换为 `1–7 音符 … G 倚音` 或 `C D E F G A B 音符 … Shift+G 倚音`。**升号**按钮与 `#` 快捷键可为当前音符切换升号变音记号（例如 `4` → `#4`）；音符处于升号状态时按钮 `aria-pressed="true"`，休止符或没有有效音符时禁用。**倚音**按钮与 `G` 快捷键使用所选音级添加/移除当前音符的倚音；在音级下拉中选择 `2`、`3`、`4` 等可直接替换倚音音高，可撤销重做，并实时反映到简谱/五线谱与所有导出格式。`importEnabled: false` 隐藏导入按钮且 `importFile()` 返回 `false`；`exportEnabled: false` 隐藏导出菜单并禁用浏览器下载方法（原始序列化 API 仍可供宿主代码调用）；两者均可在运行时通过 `setImportEnabled()` / `setExportEnabled()` 切换。`themeEnabled: false` 时隐藏主题切换、忽略 `setTheme()` 并实时跟踪系统明暗模式；`languageEnabled: false` 时隐藏语言切换、忽略 `setLanguage()` 并实时跟踪浏览器/系统语言变化（`languagechange`）；重新开启后恢复配置/已存设置。

### 歌词编辑

歌词输入框镜像当前音符歌词；输入会执行带 `coalesceKey = lyric:track:index` 的 `UpdateNoteCommand`，整个词一次撤销；按 `Enter` 光标移到下一音符并保持输入框焦点，便于连续录入。

### 播放联动

- 任何音符或元数据编辑都会暂停播放、重建时间轴并复位位置；
- `selection + loopEnabled` 转发给 `ScorePlayer.setLoop(...)`，tie 由播放器自动扩展；
- 播放高亮只切换现有 `[data-note-index]` 分组的 `.is-playing`，不逐音符重绘 SVG。

## i18n 与主题工具

`@duoscore/editor` 还导出 `createTranslator`、`resolveLanguage`、`detectBrowserLanguage`、`normalizeLanguage`、`getStoredLanguage`、`setStoredLanguage`、`LANG_STORAGE_KEY`、`BUILTIN_MESSAGES`、`SUPPORTED_LANGUAGES`、`resolveTheme`、`getSystemTheme`、`getStoredTheme`、`setStoredTheme`、`applyThemeToElement`、`watchSystemTheme`、`THEME_STORAGE_KEY` 以及完整样式字符串 `EDITOR_CSS`。详见[国际化与主题](../guide/i18n-theme)。

## 样式与隔离

- 普通模式向 `document.head` 注入一次 `<style id="duoscore-editor-style">`，所有 UI 选择器位于 `.ds-root` 之下，SVG 类名同样以 `ds-` 为前缀；
- `shadow: true`（`<duoscore-editor>` 默认使用）时样式与 DOM 位于宿主 Shadow DOM 中，通过继承的 `--duoscore-*` 变量覆盖品牌色；
- 工具栏自适应换行，560px 以下隐藏部分字段标签；`ResizeObserver` 在容器宽度变化时重排 SVG 且保持光标/选区。
