import { createHash } from 'node:crypto';
import { chineseChapterNumber } from './chapter-reader.ts';
import type { Storybook } from './yinian.ts';

const clipId = (text: string) =>
  createHash('sha256').update('xiaoxiao-12-v1\n').update(text).digest('hex').slice(0, 24);

export function buildNarration(levels: Storybook['levels']) {
  const clips = new Map<string, string>();
  const tracks = new Map<string, string[]>();
  const urls: Record<string, string> = {};

  function register(view: string, ...lines: string[]) {
    const ids = lines.map(line => {
      const text = /[。！？]$/.test(line) ? line : line + '。';
      const id = clipId(text);
      clips.set(id, text);
      return id;
    });
    const track = ids.length === 1 ? ids[0] : clipId(ids.join('\n'));
    tracks.set(track, ids);
    urls[view] = '/audio/yinian/' + track + '.mp3';
  }

  register('home', '一念之间。八十一章，八十一境。和小白鹿一起，开始问道吧。');
  register('choose', '你想扮演谁？青衣道童，还是冰雪公主？选好以后，点击开启旅程。');
  for (let page = 1; page <= 9; page++) {
    const start = chineseChapterNumber((page - 1) * 9 + 1);
    const end = chineseChapterNumber(page * 9);
    register('map-' + page, `八十一境，任选一关，听个故事。这里是第${start}关到第${end}关。`);
  }

  for (const level of levels) {
    const [ancient, modern] = level.acts;
    const intro = (act: typeof ancient, era: string) => {
      const letters = ['甲', '乙', '丙'];
      const choices = act.choices.map((choice, index) => letters[index] + '，' + choice.answer);
      return `${era}，${level.title}。${act.question}你会怎么做？${choices.join('。')}。`;
    };
    const takeaway = `${level.lesson}《道德经》第${level.label}章，${level.quote}。`;
    for (const role of ['girl', 'boy']) {
      const named = (line: string) => role === 'boy' ? line.replace(/小山(?!一样)/g, '小雪') : line;
      const modernStory = named(intro(modern, '两千年后'));
      register(`story-${level.n}-${role}`, named(intro(ancient, '很久以前')));
      for (const [first, past] of ancient.choices.entries()) {
        const echo = named('那时，' + past.outcome);
        register(`now-${level.n}-${role}-${first}`, echo, modernStory);
        for (const [second, present] of modern.choices.entries()) {
          const today = named('今天，' + present.outcome);
          register(`end-${level.n}-${role}-${first}${second}`, echo, today, takeaway);
        }
      }
    }
  }
  return { clips, tracks, urls };
}
