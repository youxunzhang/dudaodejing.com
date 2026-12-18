import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chineseChapterTags } from '../src/data/tao-chapter-tags.ts';
const categories = JSON.parse(await readFile(new URL('../src/data/tao-life-questions.json', import.meta.url), 'utf8'));
assert.equal(categories.length, 10);
assert.equal(new Set(categories.map(category=>category.id)).size, 10);
const questions = categories.flatMap(category=>category.questions);
assert.equal(questions.length, 100);
for(const field of ['id','question','answer','action']) assert.equal(new Set(questions.map(item=>item[field])).size, 100, `Duplicate ${field}`);
for(const category of categories) {
  assert.match(category.id,/^[a-z-]+$/);
  assert.ok(category.title && category.intro);
  assert.equal(category.questions.length,10);
  for(const item of category.questions) {
    assert.match(item.id,/^q-\d{3}$/);
    assert.ok(Number.isInteger(item.chapter) && item.chapter>=1 && item.chapter<=81, item.id);
    assert.ok(item.question.endsWith('？'), item.id);
    assert.ok(item.answer.length>=40 && item.action.length>=10, `${item.id}: incomplete answer`);
    assert.ok(chineseChapterTags.find(chapter=>chapter.number===item.chapter)?.quote, `${item.id}: missing source excerpt`);
  }
}
console.log('Validated 100 distinct questions in 10 scenes, complete answers/actions and valid source chapters.');
