# @duoscore/embed

零构建集成包：`<duoscore-editor>` Web Component 与压缩后的 IIFE 单文件 `dist/duoscore.min.js`（内含 core、render、player、editor）。加载脚本即自动注册自定义元素；同时转发主题与 i18n 工具。

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>

<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"></duoscore-editor>
```

以 ES Module 引入时导出 `DuoScoreElement`、`defineDuoscoreElement`、`attachIframeBridge`、`createEditor`、`createTranslator`、`resolveLanguage`、`resolveTheme`、`render`、`renderScore` 及偏好存储工具；IIFE 暴露全局 `DuoScore`。

## 属性

| 属性                 | 取值                          | 默认                           | 说明                                                                                |
| -------------------- | ----------------------------- | ------------------------------ | ----------------------------------------------------------------------------------- |
| `view`               | `auto` \| `jianpu` \| `staff` | `auto`（已存偏好，否则五线谱） | 动态生效；工具栏切换会持久化到 `localStorage`                                       |
| `input-method`       | `auto` \| `jianpu` \| `staff` | `auto`（跟随视图）             | `jianpu` 用 1–7；`staff` 用 C D E F G A B（C4 = 60）；工具栏选择会持久化            |
| `input-sound`        | `true` \| `false`             | `true`（或已存偏好）           | 输入音符或改变音高时播放短提示音                                                    |
| `perform-extensions` | `true` \| `false`             | `true`                         | 播放时应用插件演奏转换（装饰音、八度、延长、震音）                                  |
| `zoom`               | 数字 `0.5`–`2`                | `1`（或已存偏好）              | 曲谱缩放倍数（`1` = 100%）；连接后修改实时生效                                      |
| `lang`               | `auto` \| `en` \| `zh`        | `auto`                         | `auto` 允许工具栏切换并记忆                                                         |
| `theme`              | `auto` \| `light` \| `dark`   | `auto`                         | 显式值强制生效并隐藏切换按钮                                                        |
| `readonly`           | `true`/`false`/布尔属性       | `false`                        | `readonly=""` 或 `readonly="true"` 开启，`readonly="false"` 关闭                    |
| `src`                | URL                           | —                              | 拉取 JSON 并 `loadScore`；成功派发 `load`，失败设置 `data-error` 并派发 `loaderror` |
| `rate`               | number                        | `1`                            | 播放倍率                                                                            |
| `width`              | number                        | 自动测量                       | 回退排版宽度                                                                        |
| `shadow`             | `true` \| `false`             | `true`                         | 连接时读取一次；`false` 使用带 `.ds-` 前缀的 light DOM                              |
| `autofocus`          | 布尔属性                      | 关                             | 挂载后聚焦谱面                                                                      |
| `watermark`          | 文本                          | —                              | 可选水印文字，省略即关闭                                                            |
| `watermark-enabled`  | `true` \| `false`             | `true`                         | 独立开启/关闭已配置的水印                                                           |
| `import-enabled`     | `true` \| `false`             | `true`                         | 显示/隐藏导入按钮，并启用/禁用 `importFile()`                                       |
| `export-enabled`     | `true` \| `false`             | `true`                         | 显示/隐藏导出菜单，并启用/禁用浏览器下载                                            |
| `theme-enabled`      | `true` \| `false`             | `true`                         | 启用明暗切换；为 `false` 时跟随系统配色                                             |
| `language-enabled`   | `true` \| `false`             | `true`                         | 启用语言切换；为 `false` 时跟随浏览器/系统语言                                      |

## 方法

```js
const el = document.querySelector('duoscore-editor');

el.loadScore(scoreOrJson);
el.getScore();
el.setTitle('歌曲名称');
el.setComposer('作者 / 作曲');
el.setWatermark('内部草稿');              // string | { text, enabled, opacity, fontSize, angle, color } | null
el.setWatermarkEnabled(false);           // 关闭水印但保留配置
el.setWatermarkEnabled(true);            // 再次开启
el.getWatermark();                       // { text, enabled, ... } | null
el.isWatermarkEnabled();                 // boolean
el.attachAudioElement(audioElement, { offsetSeconds: 0, tempo: 96 }); // 跟随外部音频
el.setExternalPlayhead({ noteIndex: 4 }); // 自定义外部时钟高亮
el.setExternalPlayhead({ playing: false }); // 清除外部高亮
el.setFollowPlayback(true);              // 自动滚动到当前播放音符
el.scrollToNote(4);                      // 手动滚动到指定音符
el.setImportEnabled(false);              // 隐藏导入按钮；importFile 返回 false
el.setExportEnabled(false);              // 隐藏导出菜单并禁用下载方法
el.setThemeEnabled(false);               // 隐藏主题切换并跟随系统明暗模式
el.setLanguageEnabled(false);            // 隐藏语言切换并跟随浏览器/系统语言
el.importFile(file);                     // 导入 .json / .musicxml / .xml / .mid / .midi
el.exportScore('json');      // 'json' | 'musicxml' | 'midi' | 'svg' | 'png' | 'pdf'（png/pdf 返回 Promise）
el.exportJSON();             // string
el.exportMusicXML();         // string
el.exportMIDI();             // Uint8Array
el.exportSVG();              // string
el.exportPNG();              // Promise<Uint8Array>
el.exportPDF();              // Promise<Uint8Array>
el.downloadScore('png');     // 触发浏览器下载（json / musicxml / midi / svg / png / pdf）
el.downloadSVG();
el.downloadPNG();
el.downloadPDF();            // 等同 downloadScore('pdf')
el.play(fromNoteIndex?);
el.pause();
el.stop();
el.togglePlay();
el.setLoopRange(8, 16); // 音符下标，end 不含
el.clearLoop();
el.getLoop();
el.setSelection(sel); el.getSelection(); el.clearSelection();
el.setView('staff'); el.getView();
el.setInputMethod('staff'); el.setInputMethod('auto'); // 'auto' | 'jianpu' | 'staff'
el.getInputMethod(); el.getInputMethodSetting();       // 当前生效输入法 / 配置值
el.setInputSound(false); el.isInputSoundEnabled();      // 开关输入音符提示音
el.setPerformExtensions(false); el.isPerformExtensionsEnabled(); // 播放时忽略插件演奏记号
el.setZoom(1.25); el.getZoom(); el.getZoomPercent();    // 缩放曲谱（0.5–2，1 = 100%）
el.setLang('zh'); el.setLanguage('zh');
el.setTheme('dark');
el.setReadonly(true);
el.setRate(1.5);
el.undo(); el.redo();
el.reload();            // 重新拉取 src
el.getPlayer();         // ScorePlayer | null
el.getEditor();         // DuoScoreEditor | null
```

在元素连接前调用 `loadScore` 会暂存并在挂载时使用。`import-enabled` / `export-enabled` 与 `watermark` 等属性在连接后修改也会实时更新工具栏。

## 事件

编辑器事件以冒泡、可穿透 Shadow DOM 的 `CustomEvent` 重新派发，数据在 `event.detail`：

| 事件                                            | `detail`                              |
| ----------------------------------------------- | ------------------------------------- |
| `change`                                        | `{ score }`                           |
| `selectionChange`                               | `{ selection }`                       |
| `playStateChange`                               | `{ playing }`                         |
| `loopChange`                                    | `{ loop }`                            |
| `loop`                                          | `{ iteration }`                       |
| `viewChange` / `themeChange` / `languageChange` | `{ view }` / `{ theme }` / `{ lang }` |
| `cursorChange`                                  | `{ cursor }`                          |
| `playhead`                                      | `{ noteIndex }`                       |
| `rateChange`                                    | `{ rate }`                            |
| `play` / `pause` / `stop` / `end`               | `{}`                                  |
| `load` / `loaderror`                            | `{ score }` / `{ error }`             |

```js
el.addEventListener('change', (event) => save(event.detail.score));
el.addEventListener('selectionChange', (event) => console.log(event.detail.selection));
```

## Shadow DOM 与品牌色

默认使用开放 Shadow DOM（`<style data-duoscore-style>` 位于内部），宿主 CSS 不会破坏编辑器，编辑器样式也不会外泄。通过继承的 `--duoscore-*` 自定义属性覆盖品牌色：

```css
duoscore-editor {
  --duoscore-accent: #2563eb;
  --duoscore-accent-hover: #1d4ed8;
  --duoscore-accent-soft: #dbeafe;
  --duoscore-accent-contrast: #ffffff;
  display: block;
  max-width: 960px;
}
```

旧环境或不希望使用 Shadow DOM 时加 `<duoscore-editor shadow="false">`，API 完全一致。

## src 加载

`src` 拉取的 JSON 会经 `scoreFromJson` 校验；失败派发 `loaderror` 并写入 `data-error`，不会产生未处理的 Promise 拒绝。

## 构建产物

- `dist/duoscore.min.js`：IIFE、压缩、ES2020、全局 `DuoScore`，加载即注册元素；`unpkg` / `jsdelivr` 字段指向它。
- `dist/index.js` / `.cjs` / `.d.ts`：npm ESM/CJS 入口，`@duoscore/*` 依赖保持外部引用。
- gzip 体积目标 < 150KB。

## iframe 嵌入

无法注入脚本的 CMS 环境可托管包含本组件的页面，并用 `attachIframeBridge` 将 API/事件桥接到 `postMessage`。详见 [iframe 与 postMessage 指南](../integrations/iframe)。
