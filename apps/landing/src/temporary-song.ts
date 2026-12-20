import { buildDemoScore, type DemoNoteInput, type Score } from '@duoscore/core';

/** Temporary test song transcribed from the user's reference sheet. */
export const TEMP_SONG_ID = 'midu-mountain-song';

const systemA: DemoNoteInput[] = [
  // 山对山来
  { degree: 6, duration: 0.5, lyric: '山' },
  { degree: 3, duration: 0.25, lyric: '对' },
  { degree: 5, duration: 0.25 },
  { degree: 3, duration: 0.5, lyric: '山' },
  { degree: 3, duration: 0.25, lyric: '来' },
  { degree: 2, duration: 0.25 },
  // 崖对崖
  { degree: 1, duration: 0.5, lyric: '崖' },
  { degree: 2, duration: 0.25, lyric: '对' },
  { degree: 3, duration: 0.25 },
  { degree: 3, duration: 0.25, lyric: '崖' },
  { degree: 2, duration: 0.25 },
  { degree: 1, duration: 0.25 },
  { degree: 6, octave: -1, duration: 0.25 },
  // 蜜蜂采花
  { degree: 1, duration: 0.5, lyric: '蜜' },
  { degree: 2, duration: 0.25, lyric: '蜂' },
  { degree: 3, duration: 0.25 },
  { degree: 1, duration: 0.5, lyric: '采' },
  { degree: 2, duration: 0.25, lyric: '花' },
  { degree: 3, duration: 0.25 },
  // 深山里来
  { degree: 1, duration: 0.5, lyric: '深' },
  { degree: 2, duration: 0.25, lyric: '山' },
  { degree: 1, duration: 0.25, lyric: '里' },
  { degree: 6, octave: -1, duration: 1, lyric: '来', grace: { degree: 1 } },
];

const systemB: DemoNoteInput[] = [
  // 蜜蜂本为
  { degree: 3, duration: 0.5, lyric: '蜜' },
  { degree: 6, duration: 0.25, lyric: '蜂' },
  { degree: 1, octave: 1, duration: 0.25 },
  { degree: 6, duration: 0.5, lyric: '本' },
  { degree: 3, duration: 0.25, lyric: '为' },
  { degree: 5, duration: 0.25 },
  // 采花死
  { degree: 1, duration: 0.5, lyric: '采' },
  { degree: 2, duration: 0.25, lyric: '花' },
  { degree: 3, duration: 0.25, lyric: '死' },
  { degree: 3, duration: 0.25 },
  { degree: 2, duration: 0.25 },
  { degree: 1, duration: 0.25 },
  { degree: 6, octave: -1, duration: 0.25 },
  // 梁山伯为
  { degree: 1, duration: 0.5, lyric: '梁' },
  { degree: 2, duration: 0.25, lyric: '山' },
  { degree: 3, duration: 0.25 },
  { degree: 1, duration: 0.5, lyric: '伯' },
  { degree: 2, duration: 0.25, lyric: '为' },
  { degree: 3, duration: 0.25 },
  // 祝英台
  { degree: 1, duration: 0.5, lyric: '祝' },
  { degree: 2, duration: 0.25, lyric: '英' },
  { degree: 1, duration: 0.25 },
  { degree: 6, octave: -1, duration: 1, lyric: '台', grace: { degree: 1 } },
];

export function createTempSongScore(): Score {
  return buildDemoScore(7, [...systemA, ...systemB, ...systemA, ...systemB], {
    title: '弥渡山歌',
    composer: 'PHONK',
    tempo: 76,
    timeSignature: [2, 4],
  });
}
