import * as OpenCC from 'opencc-js';
import { annotatePinyin, type PinyinToken } from './tao-pinyin.ts';

const toSimplified = OpenCC.Converter({ from: 't', to: 'cn' });

// Keep the chapter's own wording and paragraph breaks. Annotate before script
// conversion so traditional-character pronunciation overrides still apply.
export function annotateSimplifiedPinyin(text: string): PinyinToken[] {
  const tokens = annotatePinyin(text);
  const characters = Array.from(toSimplified(text));
  if (characters.length !== tokens.length) {
    throw new Error(`Simplified pinyin character alignment changed: ${text}`);
  }
  return tokens.map((token, index) => ({ ...token, character: characters[index] }));
}
