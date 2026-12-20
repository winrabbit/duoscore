# 架构说明

DuoScore 遵循四条核心原则：

1. **单一数据模型**：五线谱与简谱是同一份 `Score` 的两种视图，移调、时值拆分与循环只实现一次。
2. **核心不依赖框架**：渲染是返回 SVG 字符串的纯函数；编辑器用 TypeScript 直接操作 DOM，框架绑定单独发包。
3. **所有编辑都是 Command**：撤销/重做、合并输入都通过 `History` 管理，便于测试与扩展。
4. **面向集成设计**：语言、主题、只读与回调都是实例配置项，宿主不会被强加默认行为。

## 包依赖关系

```text
@duoscore/core          @duoscore/render（SVG 字符串）
      │                      │
      ├──── @duoscore/player  │
      │            │         │
      └──────── @duoscore/editor（DOM 控制器 + i18n + 主题）
                   │   │
                   │   └── @duoscore/embed（Web Component + IIFE）
                   │
                   └── @duoscore/react

@duoscore/io（MusicXML / JSON，依赖 core）
```

| 包                 | 运行环境                | 职责                                                                                                          |
| ------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| `@duoscore/core`   | 无 DOM / 框架依赖       | `Score`/`Track`/`Note`、时值运算、调号与音级映射、`Command`、`History`、选区工具、JSON 校验、示例谱           |
| `@duoscore/render` | 纯函数，可 SSR          | `jianpu`/`staff` 排版与 SVG、`data-note-index` 命中区域、选区/光标/播放高亮类名、主题 token                   |
| `@duoscore/player` | 浏览器 Web Audio        | `buildTimeline`、tie 合并、循环区间扩展、AudioContext 预调度、可注入 `InstrumentSource`、默认 `WebAudioSynth` |
| `@duoscore/editor` | 浏览器 DOM              | 工具栏、谱面交互、键盘/指针输入、拖选循环、播放器接线、i18n、主题与偏好记忆                                   |
| `@duoscore/io`     | 纯函数（+ `DOMParser`） | MusicXML 4.0 导入导出、JSON 转发                                                                              |
| `@duoscore/embed`  | 浏览器自定义元素        | `<duoscore-editor>` 属性/方法/事件、IIFE 单文件、iframe 桥接                                                  |
| `@duoscore/react`  | React 18+               | `DuoScore` 组件、ref API、属性同步                                                                            |

## 渲染管线

`render(score, 'jianpu')` 是不依赖浏览器全局对象的纯函数：

1. 通过 `splitMeasures(notes, measureCapacity(timeSignature))` 从扁平音符推导小节；
2. 根据时值与歌词长度计算音符格与小节的固有宽度；
3. 按可用宽度将小节折行，整行按比例拉伸，末行只有一个小节时限幅避免过度拉伸；
4. 输出 SVG：背景、头部信息（`1=X`、拍号、速度）、小节线、减时线（简谱）或谱线/符干/连梁（五线谱）、连音线、带 `data-note-index` 的音符、歌词与光标竖线。

编辑器复用同一个渲染器，传入 `cursor`、`activeNote`、`selection` 选项。播放时只切换现有音符分组的 `.is-playing` 类名，不重绘整张 SVG，长谱面也保持流畅。

## 播放管线

1. `buildTimeline(score)` 将音符换算为以四分音符为 1 拍的拍位，并把同音高的连音线音符合并成一个实际发声事件。
2. `ScorePlayer` 在首次 `play()` 时惰性创建 `AudioContext`，调用 `InstrumentSource.noteOn(pitch, when, durationSeconds)`。
3. 每 25ms 定时一次，以 `AudioContext.currentTime` 为时钟提前 200ms 调度窗口内的事件；不使用逐音符 `setTimeout` 链。
4. `requestAnimationFrame` 从同一时钟换算当前拍与音符下标，仅在音符变化时发出 `cursor` 事件。
5. 循环区间以音符下标传入，跨 tie 自动扩展为完整链条，再换算为拍区间并映射到单调递增的 occurrence 坐标，循环边界无缝衔接。
6. 暂停、跳转、变速会停止已调度音源，并自当前拍重新开始一个调度段。

## 编辑器状态

`DuoScoreEditor` 维护：

- `score`：唯一可变模型（只允许 Command 修改）；
- `cursor`：插入光标 `0..notes.length`，活跃音符为 `cursor - 1`；
- `selection`：`{ trackIndex, start, end }`（end 不含），同时用于高亮与循环；
- `loopEnabled`：播放器是否循环选区；
- `history`：撤销/重做栈；
- `player`：`ScorePlayer` 实例。

每次编辑执行 Command，必要时暂停播放、重建播放器时间轴、同步循环区间、重新渲染 SVG 并派发 `change`。增删类编辑会清空选区，避免下标失效。

## 构建与发布

- TypeScript 5 strict；`tsup` 为每个包输出 ESM + CJS + `.d.ts`。
- `@duoscore/embed` 另外输出 `dist/duoscore.min.js`（IIFE，全局 `DuoScore`，打包全部 `@duoscore/*` 代码），加载即注册 `<duoscore-editor>`。
- 落地页为 Vite + React，文档站为 VitePress，共用库的 i18n/主题工具与设计 token。
- 测试使用 Vitest：模型、渲染结构、假 AudioContext 调度、编辑器 DOM 行为、React 与 Web Component 生命周期。

## 明确的范围边界

- 不做光学识谱（OMR）、MIDI 实时录制与吉他六线谱；
- 音符按轨扁平存储，不存小节线与和弦；小节始终由时值推导；
- 五线谱排版保持轻量，v0.1 以简谱为主要编辑视图。
