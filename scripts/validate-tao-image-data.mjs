import { readFile } from 'node:fs/promises';
import { pinyin } from 'pinyin-pro';
import { chapters } from '../src/data/chapters.ts';
import { readerTexts } from '../src/data/reader-texts.ts';
import { taoImageChapters } from '../src/data/tao-image-chapters.ts';
import { taoVersionTexts } from '../src/data/tao-versions.generated.ts';

const isHan = (character) => /\p{Script=Han}/u.test(character);
const failures = [];
const rows = [];

if (chapters.length !== 81) failures.push(`English chapter data: expected 81 chapters, found ${chapters.length}.`);
if (readerTexts.length !== 81) failures.push(`Reader text data: expected 81 chapters, found ${readerTexts.length}.`);
if (taoImageChapters.length !== 81) failures.push(`Image-maker data: expected 81 chapters, found ${taoImageChapters.length}.`);

for (const [versionName, texts] of Object.entries(taoVersionTexts)) {
  if (texts.length !== 81) failures.push(`${versionName}: expected 81 chapters, found ${texts.length}.`);
  for (const [index, text] of texts.entries()) {
    const hanCount = Array.from(text).filter(isHan).length;
    if (hanCount < 12) failures.push(`${versionName} chapter ${index + 1} is unexpectedly short (${hanCount} Han characters).`);
    if (/[□�]|\{\{|\}\}|===|<onlyinclude/i.test(text)) failures.push(`${versionName} chapter ${index + 1} contains a loss marker or source markup.`);
  }
}

for (const [index, chapter] of chapters.entries()) {
  if (chapter.number !== index + 1) failures.push(`English chapter position ${index + 1} is numbered ${chapter.number}.`);
  if (!chapter.chinese.trim()) failures.push(`English chapter ${chapter.number} has no Chinese source text.`);
  if (!chapter.plainEnglish.trim()) failures.push(`English chapter ${chapter.number} has no plain-English text.`);
  if (/-\{|\}-/.test(chapter.chinese)) failures.push(`English chapter ${chapter.number} still contains source markup.`);
}

for (const [index, text] of readerTexts.entries()) {
  if (!text.trim()) failures.push(`Reader chapter ${index + 1} has no text.`);
  if (/-\{|\}-/.test(text)) failures.push(`Reader chapter ${index + 1} still contains source markup.`);
}

for (const [index, chapter] of taoImageChapters.entries()) {
  if (chapter.number !== index + 1) failures.push(`Chapter position ${index + 1} is numbered ${chapter.number}.`);
  if (!chapter.text.trim()) failures.push(`Chapter ${chapter.number} has no text.`);
  if (/-\{|\}-/.test(chapter.text)) failures.push(`Chapter ${chapter.number} still contains source markup.`);

  const characters = Array.from(chapter.text);
  const hanCharacters = characters.filter(isHan);
  const generated = pinyin(hanCharacters.join(''), { type: 'array', toneType: 'symbol' });
  if (generated.length !== hanCharacters.length) {
    failures.push(`Chapter ${chapter.number}: ${hanCharacters.length} Han characters but ${generated.length} pinyin entries.`);
  }

  for (const [key, reading] of Object.entries(chapter.pinyinOverrides)) {
    const characterIndex = Number(key);
    if (!Number.isInteger(characterIndex) || characterIndex < 0 || characterIndex >= characters.length) {
      failures.push(`Chapter ${chapter.number}: invalid override index ${key}.`);
    } else if (!isHan(characters[characterIndex])) {
      failures.push(`Chapter ${chapter.number}: override index ${key} points to punctuation “${characters[characterIndex]}”.`);
    }
    if (!String(reading).trim()) failures.push(`Chapter ${chapter.number}: override index ${key} is empty.`);
  }

  rows.push({ chapter: chapter.number, han: hanCharacters.length, total: characters.length, status: chapter.reviewStatus });
}

const longest = [...rows].sort((a, b) => b.han - a.han).slice(0, 5);
console.log(`Validated ${rows.length} chapters.`);
console.log(`Longest chapters by Han count: ${longest.map((row) => `${row.chapter} (${row.han})`).join(', ')}.`);
console.log(`Layout samples: ${rows.filter((row) => row.status === 'layout-reviewed').map((row) => row.chapter).join(', ')}.`);

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  const subtitle = await readFile(new URL('../public/audio/daodejing-xiaoxiao.srt', import.meta.url), 'utf8');
  if (/-\{|\}-/.test(subtitle)) {
    console.error('Audio subtitles still contain source markup.');
    process.exitCode = 1;
  } else {
    console.log('All 81-chapter reading, print, comparison, image, and audio datasets passed structural validation.');
  }
}
