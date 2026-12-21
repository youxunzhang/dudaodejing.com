import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as OpenCC from 'opencc-js';
import { buildChapterReader, chineseChapterNumber } from '../src/data/chapter-reader.ts';
import { readerTexts } from '../src/data/reader-texts.ts';
import { pinyinChapters } from '../src/data/tao-pinyin.ts';

const subtitles = await readFile(new URL('../public/audio/daodejing-xiaoxiao.srt', import.meta.url), 'utf8');
const { chapters, timeline } = buildChapterReader(subtitles);
const simplify = OpenCC.Converter({ from: 't', to: 'cn' });
assert.equal(chapters.length, 81);
assert.equal(chapters[0].start, timeline.segments[0].start);
assert.equal(chapters.at(-1).end, timeline.duration);
for (const [number, chinese] of [[1, '一'], [10, '十'], [11, '十一'], [20, '二十'], [37, '三十七'], [81, '八十一']]) assert.equal(chineseChapterNumber(number), chinese);
let segmentCursor = 0;
for (const [index, chapter] of chapters.entries()) {
  const tokens = chapter.lines.flatMap(line => line.tokens);
  assert.equal(tokens.map(token => token.character).join(''), readerTexts[index], `Chapter ${chapter.number}: original text must remain complete and unchanged`);
  assert.equal(tokens.map(token => token.simplified).join(''), simplify(readerTexts[index]), `Chapter ${chapter.number}: simplified text must align with the recording`);
  assert.deepEqual(tokens.map(token => token.reading), pinyinChapters[index].segments.flatMap(segment => segment.tokens.map(token => token.reading)), `Chapter ${chapter.number}: preserve contextual pinyin`);
  assert.ok(chapter.translation.trim().length > 0);
  assert.ok(chapter.start < chapter.end);
  if (index) assert.equal(chapters[index - 1].end, chapter.start, 'Chapter ranges must have no gap or overlap');
  for (const line of chapter.lines) {
    assert.equal(line.firstSegment, segmentCursor, 'Every audio segment must be represented once and in order');
    assert.ok(line.lastSegment >= line.firstSegment);
    for (; segmentCursor <= line.lastSegment; segmentCursor++) {
      assert.equal(timeline.segments[segmentCursor].chapter, chapter.number);
      assert.ok(timeline.segments[segmentCursor].start >= chapter.start && timeline.segments[segmentCursor].start < chapter.end);
    }
  }
}
assert.equal(segmentCursor, timeline.segments.length);
console.log(`Chapter reader verified: 81 complete chapters, simplified/traditional alignment, contextual pinyin, chapter translations, and ${segmentCursor} audio segments with continuous chapter boundaries.`);
