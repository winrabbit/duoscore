# 数据模型

DuoScore 的所有功能都读写同一份可 JSON 序列化的结构。小节线、简谱减时线与五线谱间距从不存储，全部由时值与拍号推导。

## 类型定义

```ts
interface Score {
  key: number; // 调号半音偏移，1=C 即 key = 0
  timeSignature: [number, number];
  tempo: number; // BPM，四分音符为一拍
  tracks: Track[];
  title?: string;
  composer?: string;
  extensions?: ExtensionMap; // 按命名空间存放的扩展数据，见扩展机制指南
}

interface Track {
  name: string;
  notes: Note[]; // 扁平数组；小节线由时值推导
  extensions?: ExtensionMap;
}

interface GraceNote {
  pitch: number; // 倚音（装饰音）的 MIDI 音高
  duration?: number; // 可选的播放/导出时值提示，单位为四分音符（默认 0.25）
}

interface Note {
  pitch: number; // MIDI 音高，60 = C4，或 REST (-1)
  duration: number; // 四分音符 = 1；附点四分 = 1.5
  lyric?: string;
  tie?: boolean; // 连音线延至下一音符
  grace?: GraceNote; // 主音前的倚音（小音符装饰音 / 和弦音记号）
  spelling?: { degree: number; accidental: '' | '#' | 'b' | '##' | 'bb' | 'n'; octave: number }; // 显式音高拼写
  extensions?: ExtensionMap; // 基础模型原样保留的扩展数据
}

const REST = -1;
```

`grace` 将小装饰音附着在主音之前，不占用小节时值。简谱视图渲染为左上方小字号数字 + 双减时线 + 连向主音的弧线；五线谱渲染为带斜线的小倚音；SVG/PNG/PDF 导出、MusicXML（`<grace/>`）、MIDI 与播放均支持，`transposeScore` 会同时移调主音与倚音。

### 调号

`key` 是相对 C 大调的半音偏移，归一化到 `0..11`：

| key | 简谱   | 调性    |
| --- | ------ | ------- |
| 0   | `1=C`  | C 大调  |
| 2   | `1=D`  | D 大调  |
| 5   | `1=F`  | F 大调  |
| 7   | `1=G`  | G 大调  |
| 10  | `1=Bb` | Bb 大调 |

相对八度为 0 的音级 1 对应 MIDI `60 + key`：

```ts
pitchFromDegree(1, 0, 0); // 60 (C4)
pitchFromDegree(1, 0, 7); // 67 (G4)
pitchFromDegree(7, 0, 7); // 78 (F#5)
```

`degreeFromPitch(pitch, key)` 反向得到 `{ degree, accidental, octave }`；调外变化音返回 `'#'` 或 `'b'`。

## 时值

时值以四分音符为单位，全部是二进制精确小数：

| 音符     | `duration` |
| -------- | ---------- |
| 全音符   | `4`        |
| 二分     | `2`        |
| 附点二分 | `3`        |
| 四分     | `1`        |
| 附点四分 | `1.5`      |
| 八分     | `0.5`      |
| 附点八分 | `0.75`     |
| 十六分   | `0.25`     |
| 三十二分 | `0.125`    |

常用工具：

- `measureCapacity([num, den])`：一小节的四分音符数 `(num * 4) / den`；
- `getDurationDisplay(duration)`：返回 `{ base, dotted, underlines, short }`，`underlines` 为简谱减时线数量（0–4）；
- `toggleDot`、`nextLongerDuration`、`nextShorterDuration`；
- `splitMeasures(notes, capacity)`：按时间推导小节（音符归属其开始所在小节）；
- `noteStartBeats`、`noteEndBeats`、`totalBeats`、`noteIndexAtBeat`、`beatOfNote`。

## 连音线

`tie` 存在前一个音符上。例如 `{ pitch: 62, duration: 0.5, tie: true }` 后跟同音高音符。tie 可以连续。播放器会把同音高的连续 tie 合并为一个发声事件；循环选区会自动扩展，避免把 tie 链切断。

## 选区模型

```ts
interface Selection {
  trackIndex: number;
  start: number; // 起始音符下标（含）
  end: number; // 结束下标（不含）
}
```

`Selection` 同时用于高亮与循环播放。`ScorePlayer.setLoop({ start, end })` 接受同样的音符下标区间，内部用 `normalizeLoopRange` 扩展 tie。

## Command 与撤销重做

```ts
interface Command {
  label: string;
  coalesceKey?: string;
  do(score: Score): void;
  undo(score: Score): void;
  mergeWith?(next: Command): boolean;
}
```

内置命令：`InsertNoteCommand`、`InsertNotesCommand`、`RemoveNoteCommand`、`RemoveRangeCommand`、`UpdateNoteCommand`、`SetKeyCommand`、`SetKeyTransposeCommand`、`SetTimeSignatureCommand`、`SetTempoCommand`、`TransposeCommand`。

`History` 管理撤销/重做栈（默认上限 200），并合并相邻且 `coalesceKey` 相同的 `UpdateNoteCommand`（歌词连续输入一次撤销）。

## 移调语义

- `transposeScore(score, { semitones: 2 })` 同时移动音高与 `key`，简谱数字不变、实际调性改变（`1=C` → `1=D`）；
- `transposeScore(score, { octaves: 1 })` 只移动音高八度；
- `SetKeyTransposeCommand` 修改调号下拉时按调号差值平移音高，使已有音符的简谱写法保持不变。

## JSON 格式

`scoreToJSON(score)` / `scoreFromJSON(input)`（`@duoscore/io` 亦导出）负责序列化与校验。非法数据会抛出带路径信息的 `ScoreFormatError`。

```json
{
  "key": 0,
  "timeSignature": [4, 4],
  "tempo": 100,
  "tracks": [
    {
      "name": "Melody",
      "notes": [
        { "pitch": 64, "duration": 1, "lyric": "Ode" },
        { "pitch": 62, "duration": 0.5, "tie": true },
        { "pitch": 62, "duration": 2 }
      ]
    }
  ]
}
```
