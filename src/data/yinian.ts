import { pinyin } from 'pinyin-pro';
import { buildChapterReader, chineseChapterNumber } from './chapter-reader.ts';

// One block per chapter. Header: number, title, stamp, illustration pair, quote | takeaway.
// Two acts follow, each with a prompt and three choice/outcome pairs.
function act(line: string) {
  const [question, ...pairs] = line.split('|');
  const choices = pairs.map(pair => {
    const [answer, outcome] = pair.split('/');
    if (!answer || !outcome || answer.length > 15) throw new Error('Invalid choice ' + pair);
    return { answer, outcome };
  });
  if (!question || choices.length !== 3 || new Set(choices.map(c => c.outcome)).size !== 3)
    throw new Error('Expected three different outcomes for ' + question);
  return { question, choices };
}

export function storybook(source: string, subtitles: string) {
  const { chapters } = buildChapterReader(subtitles);
  const blocks = source.trim().split(/\r?\n\s*\r?\n/);
  if (blocks.length !== 81) throw new Error('Expected 81 stories');
  const levels = blocks.map((block, i) => {
    const [header, ancient, today] = block.split(/\r?\n/);
    const [meta, lesson] = header.split('|');
    const [n, title, stamp, art, quote] = meta.split(' ');
    const chapter = chapters[i];
    const offset = chapter.text.indexOf(quote);
    if (Number(n) !== i + 1 || offset < 0 || !title || !stamp || !lesson || !/^(?:[0-9]|1[0-5])$/.test(art))
      throw new Error('Check story ' + header);
    const sounds = chapter.lines.flatMap(l => l.tokens).slice(offset, offset + quote.length).map(t => t.reading);
    return {
      n: i + 1, label: chineseChapterNumber(i + 1), title, stamp, art: Number(art), quote, lesson, sounds,
      acts: [act(ancient), act(today)], start: chapter.start, end: chapter.end
    };
  });
  if (new Set(levels.map(l => l.stamp)).size !== 81) throw new Error('Repeated seal');
  // Generate readings once during the static build, without shipping a dictionary to a phone.
  const lines = new Set(levels.flatMap(l => [l.lesson, ...l.acts.flatMap(a =>
    [a.question, ...a.choices.flatMap(c => [c.answer, c.outcome])])]));
  const dictionary: Record<string,string> = {};
  const exceptions: Record<string,string> = {};
  for (const line of lines) {
    const sounds = pinyin(line, { type: 'array', toneSandhi: false });
    if (sounds.length !== Array.from(line).length) throw new Error('Check phonetics ' + line);
    let polyphonic = false;
    Array.from(line).forEach((c, i) => {
      if (!/\p{Script=Han}/u.test(c)) return;
      dictionary[c] ??= sounds[i];
      if (dictionary[c] !== sounds[i]) polyphonic = true;
    });
    if (polyphonic) exceptions[line] = sounds.join(' ');
  }
  return { levels, dictionary, exceptions };
}
export type Storybook = ReturnType<typeof storybook>;
