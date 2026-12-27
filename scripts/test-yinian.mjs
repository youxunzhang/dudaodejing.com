import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { storybook } from '../src/data/yinian.ts';
import { buildNarration } from '../src/data/yinian-narration.ts';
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

const { clips, tracks, urls } = buildNarration(levels);
assert.equal(Object.keys(urls).length, 81 * 2 * 13 + 11);
for (const id of clips.keys()) {
  const audio = readFileSync(new URL('../src/assets/yinian-voice/' + id + '.mp3', import.meta.url));
  assert.ok(audio.length >= 1440 && audio.length % 144 === 0, 'Incomplete MP3 ' + id);
  assert.equal(audio[4], 0, 'MP3 must start on an independent frame: ' + id);
  for (let offset = 0; offset < audio.length; offset += 144) {
    assert.equal(audio.readUIntBE(offset, 3), 0xfff364, 'Unexpected MP3 frame at ' + id);
  }
}
const narrationText = view => {
  const track = urls[view].split('/').at(-1).replace('.mp3', '');
  return tracks.get(track).map(id => clips.get(id)).join('');
};
assert.match(narrationText('story-3-girl'), /红花榜.*学堂里只有一朵红花.*轮流背一句.*先听最小的孩子背/u);
assert.match(narrationText('now-3-girl-0'), /^那时，一首诗终于背完了。两千年后/u);
assert.match(narrationText('end-3-girl-00'), /^那时，一首诗终于背完了。今天，你们笑着读完了两页。/u);
assert.match(narrationText('story-8-boy'), /你和小雪一起做了兔子灯/u);
assert.match(narrationText('story-8-girl'), /你和小山一起做了兔子灯/u);
console.log('一念之间 · 81 chapters, 162 scenes, 729 choice pairs, 81 seals, pinyin, chapter ranges and story MP3 files passed');
