import { pinyin } from 'pinyin-pro';
import { readerTexts } from './reader-texts.ts';

export const isHan = (character: string) => /\p{Script=Han}/u.test(character);
export interface PinyinToken { character: string; reading: string; }

// Lexical tones (一/不 are not respelled for connected-speech tone changes).
// Classical context overrides are explicit and local; do not mutate the library
// dictionary or silently alter the source text used by the existing audio.
const characterReadings: Record<string, string> = {
  '為': 'wéi', '長': 'cháng', '見': 'jiàn', '處': 'chǔ', '惡': 'è',
  '沒': 'mò', '數': 'shù', '強': 'qiáng', '谷': 'gǔ', '穀': 'gǔ',
  '籥': 'yuè', '梲': 'zhuó', '闚': 'kuī', '緜': 'mián', '歙': 'xī',
  '於': 'yú', '間': 'jiān', '徼': 'jiào', '夫': 'fú', '舍': 'shě',
  '氾': 'fàn', '嗄': 'shà', '號': 'háo', '虺': 'huǐ', '邪': 'yé',
};
const phraseReadings: [string, string][] = [
  ['見可欲', 'xiàn kě yù'], ['見素', 'xiàn sù'], ['自見', 'zì xiàn'], ['見賢', 'xiàn xián'],
  ['所惡', 'suǒ wù'], ['物或惡之', 'wù huò wù zhī'], ['斯惡已', 'sī è yǐ'],
  ['數窮', 'shuò qióng'], ['善數', 'shàn shǔ'], ['數輿', 'shǔ yú'],
  ['為腹', 'wèi fù'], ['為目', 'wèi mù'], ['為吾', 'wèi wú'], ['為人', 'wèi rén'],
  ['為天下渾', 'wèi tiān xià hún'], ['為無為', 'wéi wú wéi'],
  ['長之', 'zhǎng zhī'], ['長而不宰', 'zhǎng ér bù zǎi'], ['官長', 'guān zhǎng'],
  ['器長', 'qì zhǎng'], ['德乃長', 'dé nǎi zhǎng'],
  ['強為', 'qiǎng wéi'], ['強名', 'qiǎng míng'], ['強行', 'qiǎng xíng'],
  ['樂與餌', 'yuè yǔ ěr'], ['樂得', 'lè dé'], ['樂殺人', 'lè shā rén'],
  ['樂推', 'lè tuī'], ['樂其俗', 'lè qí sú'], ['好還', 'hào huán'],
  ['好徑', 'hào jìng'], ['好靜', 'hào jìng'], ['所載', 'suǒ zài'], ['載營魄', 'zài yíng pò'],
  ['萬乘', 'wàn shèng'], ['乘之', 'chéng zhī'], ['重為', 'zhòng wéi'],
  ['辎重', 'zī zhòng'], ['輜重', 'zī zhòng'], ['重積德', 'chóng jī dé'], ['民重死', 'mín zhòng sǐ'],
  ['畜之', 'xù zhī'], ['兼畜', 'jiān xù'], ['埏埴', 'shān zhí'],
  ['夫唯', 'fú wéi'], ['夫何故', 'fú hé gù'], ['也夫', 'yě fú'], ['其幾', 'qí jī'],
  ['幾於道', 'jī yú dào'], ['幾成', 'jī chéng'], ['幾喪', 'jī sàng'],
  ['行無行', 'háng wú háng'], ['被褐', 'pī hè'], ['不被甲兵', 'bù bèi jiǎ bīng'],
  ['唯之與阿', 'wéi zhī yǔ ē'], ['使有什伯', 'shǐ yǒu shí bǎi'],
  ['和大怨', 'hé dà yuàn'], ['音聲相和', 'yīn shēng xiāng hè'],
  ['萬乘之主', 'wàn shèng zhī zhǔ'], ['幾何', 'jǐ hé'], ['榮觀', 'róng guàn'],
  ['衣養', 'yì yǎng'], ['丈夫', 'zhàng fū'], ['張弓與', 'zhāng gōng yú'],
  ['無間', 'wú jiàn'],
];

export function annotatePinyin(text: string): PinyinToken[] {
  const characters = Array.from(text);
  const readings: string[] = characters.map(() => '');
  let cursor = 0;
  while (cursor < characters.length) {
    if (!isHan(characters[cursor])) { cursor++; continue; }
    const start = cursor;
    while (cursor < characters.length && isHan(characters[cursor])) cursor++;
    const phrase = characters.slice(start, cursor).join('');
    const generated = pinyin(phrase, { type: 'array', toneType: 'symbol', toneSandhi: false });
    if (generated.length !== cursor - start) throw new Error(`Unaligned pinyin: ${phrase}`);
    generated.forEach((reading, index) => { readings[start + index] = characterReadings[characters[start + index]] ?? reading; });
  }
  for (const [phrase, value] of phraseReadings) {
    const expected = Array.from(phrase);
    const syllables = value.split(' ');
    if (expected.length !== syllables.length) throw new Error(`Invalid pinyin override: ${phrase}`);
    for (let index = 0; index <= characters.length - expected.length; index++) {
      if (expected.every((character, offset) => characters[index + offset] === character)) {
        syllables.forEach((reading, offset) => { readings[index + offset] = reading; });
      }
    }
  }
  return characters.map((character, index) => ({ character, reading: readings[index] }));
}

let globalIndex = 0;
export const pinyinChapters = readerTexts.map((text, index) => {
  const tokens = annotatePinyin(text);
  const segments: { index: number; text: string; tokens: PinyinToken[] }[] = [];
  let current: PinyinToken[] = [];
  for (const token of tokens) {
    if (/[」』”’]/u.test(token.character) && !current.length && segments.length) {
      segments.at(-1)!.tokens.push(token);
      segments.at(-1)!.text += token.character;
      continue;
    }
    current.push(token);
    if (/[，。；！？,]/u.test(token.character)) {
      segments.push({ index: globalIndex++, text: current.map((item) => item.character).join(''), tokens: current });
      current = [];
    }
  }
  if (current.length) segments.push({ index: globalIndex++, text: current.map((item) => item.character).join(''), tokens: current });
  return { number: index + 1, title: text.split(/[，。；：﹕！？]/u)[0], text, segments };
});

export function buildPinyinTimeline(subtitles: string) {
  const normalize = (text: string) => Array.from(text).filter(isHan).join('');
  const seconds = (time: string) => {
    const [hours, minutes, rest] = time.split(':');
    return Number(hours) * 3600 + Number(minutes) * 60 + Number(rest.replace(',', '.'));
  };
  let cursor = 0;
  const cues = subtitles.trim().split(/\r?\n\r?\n/).map((block) => {
    const lines = block.split(/\r?\n/);
    const timing = lines[1]?.match(/([\d:,]+)\s+-->\s+([\d:,]+)/);
    if (!timing) throw new Error('Invalid pinyin audio subtitle timing');
    const text = normalize(lines.slice(2).join(''));
    const start = cursor;
    cursor += text.length;
    return { text, from: start, to: cursor, start: seconds(timing[1]), end: seconds(timing[2]) };
  });
  if (normalize(readerTexts.join('')) !== cues.map((cue) => cue.text).join('')) throw new Error('Pinyin text does not match the audio subtitles');
  let offset = 0;
  let cueIndex = 0;
  const segments = pinyinChapters.flatMap((chapter) => chapter.segments.map((segment) => {
    while (cueIndex + 1 < cues.length && offset >= cues[cueIndex].to) cueIndex++;
    const cue = cues[cueIndex];
    const ratio = (offset - cue.from) / Math.max(1, cue.to - cue.from);
    const start = cue.start + ratio * (cue.end - cue.start);
    offset += normalize(segment.text).length;
    return { chapter: chapter.number, start };
  }));
  const duration = cues.at(-1)!.end;
  const chapters = pinyinChapters.map((chapter, index) => ({
    number: chapter.number,
    start: segments.find((segment) => segment.chapter === chapter.number)!.start,
    end: segments.find((segment) => segment.chapter === index + 2)?.start ?? duration,
  }));
  return { segments, chapters, duration };
}
