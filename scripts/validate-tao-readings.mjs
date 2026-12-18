import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chineseReadings } from '../src/data/tao-translations.ts';
import { chineseChapterTags } from '../src/data/tao-chapter-tags.ts';
import { chineseChapterQuoteCopy } from '../src/data/tao-chapter-quotes.ts';
import * as OpenCC from 'opencc-js';

const commentaries = JSON.parse(await readFile(new URL('../src/data/tao-commentaries.generated.json', import.meta.url), 'utf8'));
assert.equal(chineseReadings.length, 81);
assert.equal(new Set(chineseReadings.map((chapter) => chapter.number)).size, 81);
assert.equal(commentaries.length, 81);
assert.equal(chineseChapterTags.length, 81);
assert.equal(new Set(chineseChapterTags.map((chapter) => chapter.number)).size, 81);
assert.equal(chineseChapterQuoteCopy.length, 81);
assert.equal(new Set(chineseChapterQuoteCopy.map((chapter) => chapter.number)).size, 81);
assert.equal(new Set(chineseChapterQuoteCopy.flatMap((chapter) => chapter.paraphrases)).size, 162, 'Repeated editorial quote copy');
const toSimplified = OpenCC.Converter({ from: 't', to: 'cn' });
const normalizeQuote = (text) => Array.from(toSimplified(text)).filter((character) => /\p{Script=Han}/u.test(character)).join('');
for (const [index, chapter] of commentaries.entries()) {
  const label = `Chapter ${index + 1}`;
  const reading = chineseReadings.find((item) => item.number === chapter.number);
  const tags = chineseChapterTags.find((item) => item.number === chapter.number);
  const quoteCopy = chineseChapterQuoteCopy.find((item) => item.number === chapter.number);
  assert.equal(chapter.number, index + 1, `${label}: incorrect ordering`);
  assert.ok(reading, `${label}: missing reading`);
  assert.ok(tags, `${label}: missing tags`);
  assert.ok(quoteCopy, `${label}: missing quote selections`);
  assert.equal(quoteCopy.paraphrases.length, 2, `${label}: missing editorial quote options`);
  for (const text of quoteCopy.paraphrases) {
    assert.ok(text.length >= 8 && text.length <= 40, `${label}: quote too short or long for a subtitle`);
    assert.ok(!/[<>\r\n]/.test(text), `${label}: invalid quote text`);
    assert.notEqual(text, tags.quote, `${label}: editorial line duplicates original quote`);
  }
  assert.equal(tags.keywords.length, 3, `${label}: expected three editorial keywords`);
  assert.equal(new Set(tags.keywords).size, tags.keywords.length, `${label}: duplicate keywords`);
  for (const keyword of tags.keywords) assert.ok(keyword.trim() && !/[#<>]/.test(keyword), `${label}: invalid keyword`);
  assert.ok(tags.quote && !/[#<>]/.test(tags.quote), `${label}: invalid quote`);
  assert.ok(normalizeQuote(chapter.wangBi.map((block) => block.verse).join('')).includes(normalizeQuote(tags.quote)), `${label}: representative quote not present in this chapter's source`);
  assert.ok(chapter.wangBi.map((block) => block.verse).join('').length >= 20, `${label}: missing original`);
  assert.ok(reading.translation.length >= 45, `${label}: missing translation`);
  assert.ok(reading.notes.length >= 3, `${label}: missing word notes`);
  for (const [term, explanation] of reading.notes) assert.ok(term && explanation, `${label}: empty note`);
  for (const key of ['wangBi', 'suZhe']) {
    assert.ok(chapter[key].length, `${label}: missing ${key}`);
    assert.ok(chapter[key].every((block) => block.verse), `${label}: orphan commentary in ${key}`);
    if (key !== 'wangBi' || ![31, 66].includes(chapter.number)) {
      assert.ok(chapter[key].some((block) => block.commentary), `${label}: missing ${key} commentary`);
    }
    for (const block of chapter[key]) assert.ok(!/[�<>]|延伸阅读|友情链接|STYLE4/.test(block.verse + block.commentary), `${label}: markup or invalid text`);
  }
}
console.log('Chinese readings verified: 81 chapters, originals, authored notes/translations, both ancient commentaries, chapter keywords, source-matched original quotes, and 162 distinct editorial quote options.');
