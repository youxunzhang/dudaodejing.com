import * as OpenCC from 'opencc-js';
import { pinyinChapters, buildPinyinTimeline, type PinyinToken } from './tao-pinyin.ts';
import { chineseReadings } from './tao-translations.ts';

export function chineseChapterNumber(number: number): string {
  const digits = '零一二三四五六七八九';
  if (number < 10) return digits[number];
  const tens = Math.floor(number / 10), ones = number % 10;
  return `${tens === 1 ? '' : digits[tens]}十${ones ? digits[ones] : ''}`;
}

export function buildChapterReader(subtitles: string) {
  const simplify = OpenCC.Converter({ from: 't', to: 'cn' });
  const timeline = buildPinyinTimeline(subtitles);
  const chapters = pinyinChapters.map((chapter, index) => {
    const lines: { firstSegment: number; lastSegment: number; tokens: (PinyinToken & { simplified: string })[] }[] = [];
    let current: typeof lines[number] | undefined;
    for (const segment of chapter.segments) {
      const simplified = Array.from(simplify(segment.text));
      if (simplified.length !== segment.tokens.length) throw new Error(`Reader character alignment changed in chapter ${chapter.number}`);
      current ??= { firstSegment: segment.index, lastSegment: segment.index, tokens: [] };
      current.lastSegment = segment.index;
      current.tokens.push(...segment.tokens.map((token, position) => ({ ...token, simplified: simplified[position] })));
      // Keep paired clauses together, without turning a long source sentence
      // into an unwieldy button or changing any source punctuation.
      if (segment.index - current.firstSegment >= 1 || /[。；！？][」』”’]*$/u.test(segment.text)) { lines.push(current); current = undefined; }
    }
    if (current) lines.push(current);
    const reading = chineseReadings.find(item => item.number === chapter.number);
    if (!reading) throw new Error(`Missing reader translation ${chapter.number}`);
    return {
      number: chapter.number, label: `第${chineseChapterNumber(chapter.number)}章`,
      title: simplify(chapter.title), traditionalTitle: chapter.title,
      text: simplify(chapter.text), translation: reading.translation,
      lines, start: timeline.chapters[index].start, end: timeline.chapters[index].end,
    };
  });
  return { chapters, timeline };
}
