import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { annotatePinyin, pinyinChapters, buildPinyinTimeline, isHan } from '../src/data/tao-pinyin.ts';
import { readerTexts } from '../src/data/reader-texts.ts';
import { annotateSimplifiedPinyin } from '../src/data/tao-simplified-pinyin.ts';

assert.equal(pinyinChapters.length, 81);
let characters = 0;
for (const [index, chapter] of pinyinChapters.entries()) {
  assert.equal(chapter.number, index + 1);
  assert.equal(chapter.segments.map((segment) => segment.text).join(''), readerTexts[index]);
  for (const segment of chapter.segments) {
    assert.ok(segment.tokens.some((token) => isHan(token.character)), `Chapter ${chapter.number}: punctuation-only audio segment`);
    assert.equal(segment.tokens.map((token) => token.character).join(''), segment.text);
    for (const token of segment.tokens) {
      if (isHan(token.character)) {
        assert.match(token.reading.normalize('NFD'), /^[a-z\u0300-\u036f]+$/u, `Chapter ${chapter.number}: invalid pinyin for ${token.character}: ${token.reading}`);
        characters++;
      } else assert.equal(token.reading, '');
    }
  }
}
for (const [phrase, expected] of [
  ['以萬物為芻狗', 'yǐ wàn wù wéi chú gǒu'], ['處眾人之所惡', 'chǔ zhòng rén zhī suǒ wù'],
  ['多言數窮', 'duō yán shuò qióng'], ['不見可欲', 'bù xiàn kě yù'],
  ['沒身不殆', 'mò shēn bù dài'], ['長而不宰', 'zhǎng ér bù zǎi'],
  ['為無為', 'wéi wú wéi'], ['既以為人己愈有', 'jì yǐ wèi rén jǐ yù yǒu'],
  ['行無行', 'háng wú háng'], ['被褐懷玉', 'pī hè huái yù'],
  ['天地之間', 'tiān dì zhī jiān'], ['以觀其徼', 'yǐ guān qí jiào'],
  ['萬乘之主', 'wàn shèng zhī zhǔ'], ['夫物芸芸', 'fú wù yún yún'],
]) assert.equal(annotatePinyin(phrase).map((token) => token.reading).join(' '), expected, phrase);

for (const [source, expectedText, expectedReading] of [
  ['處眾人之所惡', '处众人之所恶', 'chǔ zhòng rén zhī suǒ wù'],
  ['不見可欲', '不见可欲', 'bù xiàn kě yù'],
  ['長而不宰', '长而不宰', 'zhǎng ér bù zǎi'],
  ['為無為，則無不治。', '为无为，则无不治。', 'wéi wú wéi zé wú bù zhì'],
]) {
  const tokens = annotateSimplifiedPinyin(source);
  assert.equal(tokens.map((token) => token.character).join(''), expectedText);
  assert.equal(tokens.filter((token) => token.reading).map((token) => token.reading).join(' '), expectedReading);
}

const readingChapters = JSON.parse(await readFile(new URL('../src/data/tao-commentaries.generated.json', import.meta.url), 'utf8'));
assert.equal(readingChapters.length, 81);
for (const chapter of readingChapters) {
  for (const block of chapter.wangBi) {
    const tokens = annotateSimplifiedPinyin(block.verse);
    assert.equal(tokens.length, Array.from(block.verse).length, `Chapter ${chapter.number}: simplified text alignment`);
    for (const token of tokens) {
      if (isHan(token.character)) assert.match(token.reading.normalize('NFD'), /^[a-z\u0300-\u036f]+$/u, `Chapter ${chapter.number}: missing simplified pinyin for ${token.character}`);
      else assert.equal(token.reading, '', `Chapter ${chapter.number}: punctuation has pinyin`);
    }
  }
}

const timeline = buildPinyinTimeline(await readFile(new URL('../public/audio/daodejing-xiaoxiao.srt', import.meta.url), 'utf8'));
assert.equal(timeline.chapters.length, 81);
assert.equal(timeline.segments.length, pinyinChapters.flatMap((chapter) => chapter.segments).length);
for (let index = 1; index < timeline.segments.length; index++) assert.ok(timeline.segments[index].start >= timeline.segments[index - 1].start, 'Non-monotonic audio timeline');
for (const chapter of timeline.chapters) assert.ok(chapter.end > chapter.start);
assert.equal(timeline.chapters.at(-1).end, timeline.duration);
assert.throws(() => buildPinyinTimeline('invalid subtitle'), /timing/);
console.log(`Pinyin verified: 81 chapters, ${characters} Han annotations, ${timeline.segments.length} audio segments, exact subtitle text alignment, classical polyphonic phrases, and simplified pinyin for all 81 reading chapters.`);
