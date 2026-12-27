import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { storybook } from '../src/data/yinian.ts';
import { buildChapterReader } from '../src/data/chapter-reader.ts';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const subtitles = read('public/audio/daodejing-xiaoxiao.srt');
const { levels, dictionary, exceptions } = storybook(read('src/data/yinian-stories.txt'), subtitles);
const { chapters } = buildChapterReader(subtitles);
assert.equal(levels.length, 81);
assert.equal(new Set(levels.map(level => level.title)).size, 81);
const stamps = new Set();
const stories = new Set();
for (const [i, level] of levels.entries()) {
  const chapter = chapters[i];
  const context = 'Chapter ' + (i+1);
  assert.equal(level.n, chapter.number, context);
  assert.ok(chapter.text.includes(level.quote), context);
  assert.equal(level.sounds.length, Array.from(level.quote).length, context);
  assert.equal(level.start, chapter.start, context);
  assert.equal(level.end, chapter.end, context);
  assert.ok(existsSync(new URL('../public/yinian/sheet' + Math.floor(level.art/4) + '.webp', import.meta.url)), context);
  assert.equal(level.acts.length, 2);
  stamps.add(level.stamp);
  for (const act of level.acts) {
    assert.equal(new Set(act.choices.map(c => c.answer)).size, 3, context);
    stories.add(act.question);
    for (const line of [act.question, level.lesson, ...act.choices.flatMap(c => [c.answer,c.outcome])]) {
      const readings = exceptions[line]?.split(' ');
      Array.from(line).forEach((ch, j) => {
        if (/\p{Script=Han}/u.test(ch)) assert.ok(/^[a-zü\u00c0-\u01ff]+$/i.test(readings?.[j] ?? dictionary[ch] ?? ''), context + ' ' + ch);
      });
    }
  }
  const paths = level.acts[0].choices.flatMap(a => level.acts[1].choices.map(b => a.outcome + b.outcome));
  assert.equal(new Set(paths).size, 9, context);
}
assert.equal(stamps.size, 81);
assert.equal(stories.size, 162);
assert.equal(levels[7].title, '兔子灯');
assert.equal(levels[48].title, '一把小伞');
console.log('一念之间 · 81 chapters, 162 scenes, 729 choice pairs, 81 seals, pinyin and audio ranges passed');
