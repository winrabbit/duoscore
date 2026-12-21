# @duoscore/core

无框架、无 DOM 依赖的数据模型、Command、历史栈与乐理工具，可在 Node / SSR 中使用。

```ts
import { createEmptyScore, createNote, createRest, REST, createDemoScore, buildDemoScore } from '@duoscore/core';
```

## 模型与工厂

`Score`、`Track`、`Note`、`Selection` 结构见[数据模型](../guide/data-model)。

| 函数                                      | 说明                                             |
| ----------------------------------------- | ------------------------------------------------ |
| `createEmptyScore(partial?)`              | 创建归一化乐谱，默认一条空 `Melody` 轨           |
| `createNote(pitch, duration, extra?)`     | `extra` 可含 `{ lyric, tie, grace, extensions }` |
| `createRest(duration)`                    | 休止符（`pitch = REST`）                         |
| `createTrack(name?, notes?)`              | 创建轨并克隆音符                                 |
| `cloneNote` / `cloneTrack` / `cloneScore` | 深拷贝                                           |
| `normalizeKey(key)`                       | 归一化到 `0..11`                                 |
| `normalizeTimeSignature(ts)`              | 归一化拍号                                       |
| `normalizeTempo(bpm)`                     | 限制在 `20..400`                                 |
| `normalizePitch(pitch)`                   | 四舍五入到 `0..127`，保留 `REST`                 |
| `normalizeDuration(duration)`             | 对齐到 1/64 四分音符精度，非法值回退 1           |

常量：`REST = -1`、`SCORE_VERSION`、`DEFAULT_TEMPO = 100`、`MIN_TEMPO`、`MAX_TEMPO`。

示例谱：`buildDemoScore(key, sequence, options?)` 接受 `{ degree, octave?, duration?, lyric?, tie? }` 数组；`createDemoScore()` 返回内置公有领域《欢乐颂》片段（8 小节、30 个音符、4/4、C 大调、速度 96）。

## 扩展数据

`Score.extensions`、`Track.extensions` 与 `Note.extensions` 用于保存按命名空间分组的扩展记录（`{ version, data, meta? }`），并会在校验、克隆与 JSON 往返中完整保留。辅助函数：`validateExtensionMap`、`validateExtensionRecord`、`validateJson`、`isValidExtensionNamespace`、`getExtensionRecord`、`getExtensionData`、`setExtension`、`deleteExtension`、`listExtensionNamespaces`、`cloneExtensionMap`、`ExtensionFormatError`。完整规范见[扩展机制与 `Score.extensions`](../guide/extensions)。

## 时值与小节

| 函数                                             | 说明                                                                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `measureCapacity([num, den])`                    | 小节长度（四分音符单位）`(num * 4) / den`                                                                                    |
| `splitMeasures(notes, capacity)`                 | 返回 `Measure[]`（`{ index, capacity, notes, startBeat, endBeat }`，音符项含 `{ note, index, offset, startBeat, endBeat }`） |
| `getDurationDisplay(duration)`                   | `{ base, dotted, underlines, short }`                                                                                        |
| `getExtensionDashes(duration)`                   | 增时线数量：二分 1、附点二分 2、全音符 3                                                                                     |
| `toggleDot(duration)`                            | 附点开关（×1.5 / ÷1.5）                                                                                                      |
| `nextLongerDuration` / `nextShorterDuration`     | 基础时值步进                                                                                                                 |
| `totalBeats` / `noteStartBeats` / `noteEndBeats` | 拍位统计                                                                                                                     |
| `noteIndexAtBeat(notes, beat)`                   | 某拍对应的音符下标或 `null`                                                                                                  |
| `beatOfNote(notes, index)`                       | 音符起始拍                                                                                                                   |
| `DURATION_CHOICES`                               | 全音符→十六分的 `[{ id, value }]`                                                                                            |

常量：`DURATION_WHOLE = 4`、`DURATION_HALF = 2`、`DURATION_QUARTER = 1`、`DURATION_EIGHTH = 0.5`、`DURATION_SIXTEENTH = 0.25`、`DURATION_THIRTY_SECOND = 0.125`、`EPSILON`。

## 音高与调号

| 函数                                              | 说明                                                           |
| ------------------------------------------------- | -------------------------------------------------------------- |
| `pitchFromDegree(degree, octave, key)`            | 音级 1–7 + 相对八度 + 调号 → MIDI                              |
| `degreeFromPitch(pitch, key)`                     | → `{ degree, accidental: '' \| '#' \| 'b', octave }` 或 `null` |
| `keyName(key)` / `degreeLabel(key)`               | `'C'` … `'B'` / `'1=C'`                                        |
| `pitchName(midi)`                                 | 如 `'C4'`、`'F#5'`、`'Rest'`                                   |
| `midiToFrequency(midi)`                           | A4 = 440Hz 十二平均律                                          |
| `transposePitch(pitch, semitones)`                | 单音移调（休止符不变）                                         |
| `transposeScore(score, { semitones?, octaves? })` | 纯函数返回移调副本                                             |
| `transposeScoreInPlace(score, options)`           | 原地移调；半音移调同时改 `key`                                 |

另导出 `KEY_NAMES`、`KEY_CHOICES`、`MAJOR_SCALE`。

## Command 与历史栈

```ts
import { History, InsertNoteCommand, UpdateNoteCommand, SetKeyTransposeCommand } from '@duoscore/core';

const history = new History(200);
history.execute(score, new InsertNoteCommand(0, 0, createNote(60, 1)));
history.undo(score);
history.redo(score);
history.canUndo();
history.canRedo();
history.state(); // { canUndo, canRedo, undoLabel, redoLabel }
history.clear();
```

命令列表：

- `InsertNoteCommand(trackIndex, index, note, label?)`
- `InsertNotesCommand(trackIndex, index, notes, label?)`
- `RemoveNoteCommand(trackIndex, index, label?)`
- `RemoveRangeCommand(trackIndex, start, end, label?)`（`end` 不含）
- `UpdateNoteCommand(trackIndex, index, before, after, label?, coalesceKey?)`
- `SetKeyCommand(key)`（仅改调号）
- `SetKeyTransposeCommand(key)`（改调号并平移音高，保持简谱写法）
- `SetTimeSignatureCommand([num, den])`
- `SetTempoCommand(bpm)`
- `UpdateMetaCommand(field, value, label?, coalesceKey?)`（编辑 `'title'` / `'composer'`，支持撤销与合并）
- `SetTitleCommand(title)` / `SetComposerCommand(composer)`（元数据便捷命令，空字符串清除字段）
- `TransposeCommand({ semitones?, octaves? })`

连续且 `coalesceKey` 相同的 `UpdateNoteCommand` 会在 `History` 中合并（保留最初的 `before` 用于撤销）。

## 选区工具

`clampSelection(selection, trackLength)`、`makeSelection(trackIndex, a, b)`、`selectionToLoopRange(selection)`、`loopRangeToSelection(trackIndex, loop)`、`selectionLength(selection)`、`selectionContains(selection, index)`。

## 序列化

- `scoreToJSON(score, pretty = true)`
- `scoreFromJSON(input)`：接受 JSON 字符串或对象，校验并归一化，失败抛 `ScoreFormatError`
- `validateScore(value)`：返回归一化 `Score` 或抛错
- `isScore(value)`：布尔判断
