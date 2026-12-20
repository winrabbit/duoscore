# @duoscore/player

基于 AudioContext 的播放调度器，支持段落循环、变速与可注入音源，可在测试中注入假时钟与假音源。

```ts
import { ScorePlayer, WebAudioSynth, createAudioContext } from '@duoscore/player';

const player = new ScorePlayer({
  rate: 1,
  lookaheadMs: 200,
  intervalMs: 25,
  leadInMs: 40,
  // audioContext: myAudioContext,
  // source: myInstrument, // InstrumentSource 实例或 (ctx) => InstrumentSource
});

player.setScore(score);
player.setLoop({ start: 4, end: 8 }); // 音符下标，end 不含；自动扩展 tie
player.play(); // 从当前位置开始/继续
player.play(4); // 跳到第 4 个音符并播放
player.pause();
player.stop();
player.toggle();
player.seekToNote(2);
player.seekToBeat(1.5);
player.setRate(0.75); // 允许 0.25–3，工具栏提供 0.5×–2×
player.getRate();
player.getLoop(); // 扩展后的 { start, end } | null
player.getLoopBeats(); // { start, end } 拍区间 | null
player.getPositionBeat();
player.getCurrentNoteIndex();
player.getDurationBeats();
player.getDurationSeconds();
player.getTimeline();
player.getScore();
player.isPlaying();
player.dispose();
```

## 调度模型

- **时间轴**：`buildTimeline(score, trackIndex)` 为音符记录 `startBeat`、`endBeat`、`durationBeats`（四分音符为 1 拍），并生成实际发声事件 `events`（同音高连续 tie 合并，时值相加）。
- **时钟**：仅使用 `AudioContext.currentTime`。每 `intervalMs`（默认 25ms）检查窗口 `[currentBeat, currentBeat + lookahead]`（默认 200ms 加上 1ms 容差），以精确 AudioContext 时间戳调用音源；启动时有短暂 lead-in（播放器默认 60ms，编辑器使用 40ms）吸收调度延迟。
- **视觉光标**：`requestAnimationFrame` 从同一 AudioContext 时钟推导当前拍与音符下标，仅在变化时派发 `cursor(noteIndex, beat)`，因此声音与高亮共享时钟、零漂移。
- **循环**：`setLoop({ start, end })` 经 `normalizeLoopRange` 跨 tie 扩展后换算为拍边界，事件按循环长度取模调度；跨圈时派发 `loop(iteration)`。
- **变速 / 跳转 / 改循环**：停止已调度音源，并从当前拍按新参数重新开始调度段。
- **结束**：派发 `cursor(null, 0)`、`end`、`stateChange(false)` 并将位置复位为 0。

## 选项

| 选项           | 默认                     | 说明                              |
| -------------- | ------------------------ | --------------------------------- |
| `audioContext` | 惰性创建                 | 注入已有 `AudioContext`           |
| `source`       | `new WebAudioSynth(ctx)` | `InstrumentSource` 实例或工厂函数 |
| `trackIndex`   | `0`                      | 播放轨道                          |
| `rate`         | `1`                      | 播放倍率                          |
| `loop`         | `null`                   | 初始循环 `{ start, end }`         |
| `lookaheadMs`  | `200`                    | 预调度窗口                        |
| `intervalMs`   | `25`                     | 调度定时器间隔                    |
| `leadInMs`     | `60`                     | 首音前的调度提前量                |

## 事件

```ts
const off = player.on('cursor', (noteIndex, beat) => {});
off();

player.on('play', () => {});
player.on('pause', () => {});
player.on('stop', () => {});
player.on('end', () => {});
player.on('loop', (iteration) => {});
player.on('cursor', (noteIndex, beat) => {}); // 休止/停止时为 null
player.on('stateChange', (playing) => {});
player.on('rateChange', (rate) => {});
player.on('loopChange', (range) => {});
```

若运行环境没有 Web Audio 实现，`play()` 会安静失败（不抛异常）。`tick()` 是公开方法，便于测试同步驱动一次调度窗口与光标更新。

## 音源接口

```ts
interface InstrumentSource {
  noteOn(pitch: number, when: number, durationSeconds: number, velocity?: number): void;
  allNotesOff?(): void;
  dispose?(): void;
}
```

`when` 与 `durationSeconds` 使用 `AudioContext` 时间。`allNotesOff()` 需立即停止并取消已调度声音（暂停、停止、跳转、变速时调用）。

### 默认合成音

`new WebAudioSynth(ctx, { volume?, waveform? })`：每个音符两个振荡器（默认三角波 + 高八度正弦波）经过柔和 ADSR 包络与主增益，零依赖。

```ts
const player = new ScorePlayer({
  source: (ctx) => ({
    noteOn(pitch, when, duration) {
      // 转发给 smplr、SoundFont 采样器或 Web MIDI 输出
    },
    allNotesOff() {},
  }),
});
```

## 纯时间轴工具

`buildTimeline(score, trackIndex?)`、`expandLoopRange(notes, start, end)`、`normalizeLoopRange(notes, range)`、`noteIndexAtTimelineBeat(timeline, beat)`、`beatOfTimelineNote(timeline, index)`。

## 限制

- 每首乐谱单一速度（无速度自动化）；
- 每轨单声部序列，v0.1 不建模同时发声的和弦；
- 不内置 MIDI 输出，可注入 `InstrumentSource` 接入。
