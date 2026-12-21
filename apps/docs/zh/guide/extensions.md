# 扩展机制与 `Score.extensions`

DuoScore 采用 **open-core 扩展模式**：`@duoscore/*` 基础包保持 MITNC-1.0 协议并提供通用扩展点；高级功能（例如商业版 **Studio**）可以放在独立包中、采用独立商业协议，通过基础扩展 API 挂载。

扩展系统不感知具体业务语义：基础包只负责校验、深拷贝、序列化和保留扩展数据，并提供 UI、SVG 叠加层与可撤销乐谱更新的钩子，不解释任何扩展 payload。

## 数据规范（`Score.extensions`）

扩展数据可以挂在三个层级：

- `Score.extensions?: ExtensionMap`
- `Track.extensions?: ExtensionMap`
- `Note.extensions?: ExtensionMap`

每个 map 以**全局唯一的扩展命名空间**为 key，值为带版本号的记录：

```ts
interface ExtensionRecord<T extends JsonValue = JsonValue> {
  /** 扩展自有的 schema 版本（非空字符串或有限数字）。 */
  version: string | number;
  /** 扩展自有的 JSON 数据。 */
  data: T;
  /** 可选 JSON 元数据，基础包不解释。 */
  meta?: JsonObject;
}

type ExtensionMap = Record<string, ExtensionRecord>;
```

### 命名空间 ID

- 规则：`^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$`
- 最长 64 个字符
- 示例：`studio`、`com.example.studio`、`acme-studio`
- 非法示例：`Studio`、`Bad Namespace`、`../escape`、空字符串

请使用扩展或组织自有前缀（例如反向域名）作为 ID，并在 `Score.extensions`、`RenderExtension.id` 与 `EditorExtension.id` 中保持一致。

### 仅允许 JSON 数据

`data` 与 `meta` 必须是纯 JSON 值：

- 允许：`null`、布尔值、有限数字、字符串、数组、普通对象
- 拒绝：函数、Symbol、`BigInt`、`NaN`、`Infinity`、类实例、`Date`/`Map`/`Set` 以及循环引用（抛出 `ExtensionFormatError`）；对象中的 `undefined` 字段会被忽略

记录包装对象只允许 `version` / `data` / `meta` 三个字段，未知字段会被拒绝，以保证格式可预测。基础包在 `validateScore()`、`scoreFromJSON()`、`cloneScore()`、`cloneNote()`、`cloneTrack()` 中会深拷贝并无损保留扩展数据。

```json
{
  "key": 0,
  "timeSignature": [4, 4],
  "tempo": 96,
  "extensions": {
    "studio": {
      "version": 1,
      "data": {
        "dynamics": [{ "beat": 0, "mark": "mf" }],
        "rehearsalMarks": [{ "measure": 1, "text": "A" }]
      }
    }
  },
  "tracks": [
    {
      "name": "Melody",
      "extensions": {
        "com.example.arranger": { "version": "1.0.0", "data": { "layout": "wide" } }
      },
      "notes": [
        {
          "pitch": 60,
          "duration": 1,
          "extensions": {
            "studio": { "version": 1, "data": { "articulation": "staccato" } }
          }
        }
      ]
    }
  ]
}
```

### 保留规则与边界

- JSON 导入导出（`scoreToJSON`、`scoreFromJSON`、`validateScore`、`cloneScore`）在三个层级完整保留扩展数据。
- 编辑器撤销/重做、复制粘贴与乐谱修改会通过 core 克隆函数保留扩展记录。
- 移调只改变 `pitch`，不会自动修改扩展 payload；如果扩展存储绝对音高或拍位置，需通过命令自行更新。
- MusicXML / MIDI 导入导出目前**不包含**扩展 payload；扩展数据只保存在 DuoScore JSON 文档中。
- 非法扩展数据在辅助函数中抛出 `ExtensionFormatError`，在校验乐谱文档时抛出 `ScoreFormatError`。

### Core 辅助函数

```ts
import {
  EXTENSION_NAMESPACE_PATTERN,
  ExtensionFormatError,
  cloneExtensionMap,
  deleteExtension,
  getExtensionData,
  getExtensionRecord,
  isValidExtensionNamespace,
  listExtensionNamespaces,
  setExtension,
  validateExtensionMap,
} from '@duoscore/core';

setExtension(score, 'studio', 1, { dynamics: [{ beat: 0, mark: 'mf' }] });
getExtensionData(score, 'studio'); // data 的深拷贝
getExtensionRecord(score, 'studio'); // { version, data, meta? } 的深拷贝
deleteExtension(score, 'studio');
```

## 渲染扩展钩子（`@duoscore/render`）

`RenderOptions.extensions` 接收叠加层渲染器数组。每个渲染器会拿到最终排版结果（包含音符盒与小节盒），返回的 SVG 会追加在核心记谱内容之后，并包裹在 `<g class="ds-extension-layer" data-extension="…">` 中：

```ts
import { renderScore, type RenderExtension } from '@duoscore/render';

const studioLayer: RenderExtension = {
  id: 'studio',
  render(context) {
    // context.score / context.view / context.width / context.height
    // context.notes: NoteBox[]     ({ index, x, y, measureIndex, systemIndex })
    // context.measures: MeasureBox[] ({ index, x, y, width, height, systemIndex, startBeat, endBeat })
    // context.extension: score.extensions?.['studio']
    return context.measures.map((measure) => `<text x="${measure.x + 6}" y="${measure.y + 14}">…</text>`).join('');
  },
};

const svg = renderScore(score, { view: 'staff', extensions: [studioLayer] });
```

叠加层错误互相隔离：某个渲染器抛错时只跳过它，核心谱面仍正常渲染。可通过 `context.options` 读取当前渲染选项（`cursor`、`activeNote`、`selection` 等），并使用 `--_ds-*` / `--duoscore-*` CSS 变量，使记号跟随明暗主题。

`renderWithLayout(score, options)` 返回 `{ result, notes, measures }`，工具链也可以在不解析 HTML 的情况下直接使用同一份排版数据。

## 编辑器扩展 API（`@duoscore/editor`）

通过 `createEditor` 注册扩展：

```ts
import { createEditor, type EditorExtension } from '@duoscore/editor';

const studio: EditorExtension = {
  id: 'studio',
  name: 'DuoScore Studio',
  version: 1,
  activate(api) {
    api.addStyles('.studio-panel { display: flex; gap: 6px; }');

    api.registerPanel({
      id: 'inspector',
      mount(container) {
        container.innerHTML = '<div class="studio-panel">Studio inspector</div>';
      },
      update(api) {
        // 工具栏/谱面状态同步时调用
      },
    });

    api.registerToolbarAction({
      id: 'dynamics',
      label: '力度',
      type: 'toggle',
      pressed: () => Boolean(api.getScore().extensions?.['studio']),
      onActivate: () => {
        api.updateScore('Add dynamic mark', (draft) => {
          draft.extensions = {
            ...(draft.extensions ?? {}),
            studio: { version: 1, data: { dynamics: [{ beat: 0, mark: 'mf' }] } },
          };
        });
      },
    });
  },
  render(context) {
    return `<text class="studio-dynamic" x="12" y="${context.height - 12}">mf</text>`;
  },
};

const editor = createEditor({
  container,
  score,
  extensions: [studio],
});
```

### `EditorExtension`

| 字段                        | 说明                                                                                                                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                        | 命名空间 ID，使用 `isValidExtensionNamespace` 校验；同一编辑器内不可重复                                                                                                                                                  |
| `name` / `version`          | 可选元数据，供宿主 UI 与诊断使用                                                                                                                                                                                          |
| `activate(api)`             | 挂载时调用一次，可返回清理函数                                                                                                                                                                                            |
| `render(context)`           | 可选 SVG 叠加层渲染函数，上下文与渲染扩展一致                                                                                                                                                                             |
| `playback(events, context)` | 可选播放转换函数：接收基础发声事件（`noteIndex`、`noteIndices`、`pitch`、`startBeat`、`durationBeats`、`endBeat`，可选 `velocity`、`gracePitch`）并返回实际演奏事件；异常通过 `extensionError`（`phase: 'playback'`）隔离 |

### `EditorExtensionApi`

| 成员                                          | 说明                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| `editor`                                      | 底层 `DuoScoreEditor` 实例                                                    |
| `extensionId`                                 | 当前扩展的命名空间 ID                                                         |
| `updateScore(label, update)`                  | 在可撤销命令中修改克隆后的 `Score` 草稿（只读模式不生效）；可返回替换后的乐谱 |
| `executeCommand(command)`                     | 通过编辑器历史栈执行任意 `@duoscore/core` `Command`（只读模式不生效）         |
| `registerToolbarAction(action)`               | 在工具栏扩展区添加按钮/开关，返回注销函数                                     |
| `registerPanel(panel)`                        | 在谱面上方挂载 DOM 面板，返回注销函数                                         |
| `addStyles(css)`                              | 向 Shadow DOM / document head 注入扩展样式，返回清理函数                      |
| `getScore()` / `getView()` / `getSelection()` | 读取当前编辑器状态                                                            |
| `getActiveNoteIndex()`                        | 当前编辑音符下标（`cursor - 1`），无或只读时为 `null`                         |
| `translate(key, params?)`                     | 使用编辑器当前语言包翻译                                                      |
| `refresh()`                                   | 仅重新渲染叠加层并同步工具栏/面板                                             |
| `onDispose(cleanup)`                          | 注册清理函数（编辑器销毁或扩展移除时运行）                                    |

工具栏动作提供稳定选择器 `[data-action="ext:<extensionId>:<actionId>"]` 与 `data-extension-id`；面板渲染在 `[data-role="extension-panels"]` 中，带 `data-extension-panel="<panelId>"`。所有扩展回调均做错误隔离，并通过编辑器 `extensionError` 事件（`{ extensionId, phase, error }`）与 `onExtensionError` 配置回调上报。

### 生命周期与清理

- 扩展在首次工具栏/谱面渲染前激活，因此工具栏动作、样式与渲染叠加层会立即生效。
- `activate()` 可返回清理函数，也可通过 `api.onDispose()` 或面板 `mount()` 返回值注册；编辑器 `destroy()` 时统一执行。
- 工具栏 `hidden()` / `disabled()` / `pressed()` 回调与面板 `update()` 会在工具栏同步时执行，便于扩展响应选区、光标与乐谱变化。
- 扩展文案可通过 `api.translate()` 使用编辑器语言包，或基于 `api.editor.getLanguage()` 渲染自己的多语言文案。

### 运行时注册

```ts
const uninstall = editor.registerExtension(extension);
editor.getExtensions(); // 已激活的扩展命名空间 ID
editor.unregisterExtension('studio');
uninstall();
```

`registerExtension()` 立即激活扩展并返回幂等的卸载函数；`unregisterExtension()` 会移除其工具栏动作、面板、样式与渲染叠加层。`EXTENSION_API_VERSION`（`1`）表示扩展契约版本。

### 协议边界

扩展 API 与 `Score.extensions` 规范属于 MITNC-1.0 基础包。商业版 Studio 可以放在独立仓库/独立包中，采用自己的商业协议，依赖 `@duoscore/*`，通过 `extensions: [studio()]` 注册，而高级功能代码不进入 MITNC 基础包。

## 插件管理器与插件市场（`@duoscore/plugins`）

插件通过 JSON manifest 描述，并由 `@duoscore/plugins` 在运行时加载。官方插件市场地址：**https://duoscore.codists.space/marketplace/**。

```json
{
  "id": "duoscore.ornaments",
  "name": "Ornaments & Articulations",
  "version": "0.1.0",
  "apiVersion": 1,
  "entry": "./duoscore.ornaments/index.js",
  "sha256": "…",
  "license": "MITNC-1.0",
  "official": true,
  "capabilities": ["score:read", "score:write", "render:overlay", "ui:toolbar", "ui:panel", "styles"],
  "compatibility": { "editor": ">=0.2.4" },
  "locales": { "zh": { "name": "装饰音与演奏法记号", "description": "…" } }
}
```

插件模块导出 `EditorExtension`，或导出工厂函数 `createExtension(context)`（具名或默认导出）。管理器会基于 registry URL 解析相对 `entry`、校验 `sha256`、检查 `apiVersion` 与编辑器版本兼容性，并把扩展注册进编辑器：

```ts
import { createPluginManager } from '@duoscore/plugins';

const plugins = createPluginManager({
  editor,
  registryUrl: 'https://duoscore.codists.space/marketplace/plugins/registry.json',
  editorVersion: '0.2.4',
  storage: localStorage,
});

await plugins.fetchRegistry();
const installed = await plugins.restoreInstalled(); // 恢复本地已安装插件
await plugins.install('duoscore.ornaments');
await plugins.uninstall('duoscore.ornaments');
plugins.destroy();
```

已安装列表保存在 `duoscore.marketplace.installed.v1`。注册表格式：`{ "version": 1, "plugins": PluginManifest[] }`。导出包含 `validatePluginManifest`、`validatePluginRegistry`、`fetchPluginRegistry`、`checkPluginCompatibility`、`satisfiesVersionRange`、`resolvePluginEntry`、`verifyPluginSha256`、`loadPluginModule`、`extensionFromPluginModule`、`createPluginManager`。

官方插件：

- `@duoscore/plugin-ornaments`（`duoscore.ornaments`）——演奏法（断奏、保持音、重音、强重音）、装饰音（颤音、波音、回音）与连音线，数据保存在 `note.extensions['duoscore.ornaments']`。
- `@duoscore/plugin-pitch`（`duoscore.pitch`）——临时变音记号（升号、降号、还原号、重升、重降）、八度记号（8va、8vb、15ma、15mb）与显式音高拼写（`note.spelling`），数据保存在 `note.extensions['duoscore.pitch']`。
- `@duoscore/plugin-duration`（`duoscore.duration`）——复附点、延长记号、震音斜线与延音线控制，数据保存在 `note.extensions['duoscore.duration']`。

三个插件均同时支持五线谱与简谱渲染，并提供可撤销的工具栏与面板操作。插件的演奏记号也会在播放时生效（`EditorExtension.playback`）：演奏法（断奏/保持音/重音/强重音）、装饰音（颤音/波音/回音，辅助音按当前调号与临时变音选择）、连音线连奏、八度记号（`8va`/`8vb`/`15ma`/`15mb`）、延长记号与震音。可通过 `performExtensions: false`、`editor.setPerformExtensions(false)` 或工具栏的**插件演奏**开关关闭；关闭后按基础谱面播放。MIDI 导出同步应用当前启用的演奏转换，MusicXML 保留记谱数据。
