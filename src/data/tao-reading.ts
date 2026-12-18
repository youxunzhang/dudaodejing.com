import commentaries from './tao-commentaries.generated.json';
import { chineseReadings } from './tao-translations';
import { chineseChapterTags } from './tao-chapter-tags';
import { chineseChapterQuoteCopy, type ChineseChapterQuote } from './tao-chapter-quotes';

export const readingChapters = commentaries.map((chapter) => {
  const reading = chineseReadings.find((item) => item.number === chapter.number);
  if (!reading) throw new Error(`Missing Chinese reading for chapter ${chapter.number}`);
  const original = chapter.wangBi.map((block) => block.verse).filter(Boolean);
  if (!original.length) throw new Error(`Missing original for chapter ${chapter.number}`);
  const title = original[0].split(/[，。；：﹕！？「]/)[0];
  const tags = chineseChapterTags.find((item) => item.number === chapter.number);
  if (!tags) throw new Error(`Missing Chinese chapter tags for chapter ${chapter.number}`);
  const quoteCopy = chineseChapterQuoteCopy.find((item) => item.number === chapter.number);
  if (!quoteCopy) throw new Error(`Missing Chinese quote selections for chapter ${chapter.number}`);
  const quotes: ChineseChapterQuote[] = [
    { text: tags.quote, kind: 'original' },
    ...quoteCopy.paraphrases.map((text) => ({ text, kind: 'paraphrase' as const })),
  ];
  return { ...chapter, ...reading, original, title, keywords: tags.keywords, featuredQuote: tags.quote, quotes, href: `/zh/daodejing/${chapter.number}/` };
});

export type ReadingChapter = typeof readingChapters[number];
