import { parseFragment } from 'parse5';
import { readFile, writeFile } from 'node:fs/promises';

// Import only the public-domain ancient commentaries, never the site's modern
// translation or editorial notes. Source markup is converted to plain text.
const clean = (text) => text.replace(/[\s\u3000\u00a0]+/g, ' ').trim();
const content = (node) => node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(content).join('');

const wangBiSource = 'https://zh.wikisource.org/wiki/道德經_(王弼本)';
function cleanWiki(text) {
  return clean(text.replace(/-\{([^{}]*)\}-/g, '$1')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\(按此段注文原脫[^)]*\)/g, ''));
}

// The complete Wang Bi transcription avoids several obvious character errors
// in the reference site's copy. Do not include later postscripts, pronunciation
// appendices, or modern editorial apparatus as Wang Bi's commentary.
function parseWangBi(wikitext) {
  const body = wikitext.split(/^=跋/m)[0];
  const headings = [...body.matchAll(/^==([^=\n]+章)==\s*$/gm)];
  if (headings.length !== 81) throw new Error(`Wang Bi source: expected 81 headings, found ${headings.length}`);
  return headings.map((heading, index) => {
    const chunk = body.slice(heading.index + heading[0].length, headings[index + 1]?.index ?? body.length);
    const blocks = [];
    let verse = '';
    for (const raw of chunk.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('=') || (line.startsWith(':') && !line.startsWith(':{{*|'))) continue;
      if (line.startsWith(':{{*|')) {
        if (!line.endsWith('}}')) throw new Error(`Chapter ${index + 1}: multiline annotation needs review`);
        blocks.push({ verse: cleanWiki(verse), commentary: cleanWiki(line.slice(5, -2)) });
        verse = '';
      } else verse += cleanWiki(line);
    }
    if (verse) blocks.push({ verse: cleanWiki(verse), commentary: '' });
    if (!blocks.length || blocks.some((block) => !block.verse || /[{}<>�]/.test(block.verse + block.commentary))) throw new Error(`Chapter ${index + 1}: invalid Wang Bi source`);
    return blocks;
  });
}

const wikiUrl = new URL('https://zh.wikisource.org/w/api.php');
wikiUrl.search = new URLSearchParams({ action: 'parse', page: '道德經 (王弼本)', prop: 'wikitext', format: 'json' }).toString();
const wikiResponse = await fetch(wikiUrl, { signal: AbortSignal.timeout(45000) });
if (!wikiResponse.ok) throw new Error(`Wang Bi source: HTTP ${wikiResponse.status}`);
const wikiPayload = await wikiResponse.json();
const wangBiChapters = parseWangBi(wikiPayload.parse.wikitext['*']);
const target = new URL('../src/data/tao-commentaries.generated.json', import.meta.url);
const existing = process.argv.includes('--refresh') ? [] : JSON.parse(await readFile(target, 'utf8').catch(() => '[]'));

function parseCommentary(html, label, allowNoCommentary = false) {
  const root = parseFragment(html);
  const blocks = [];
  let verse = '';
  let commentary = '';
  function flush() {
    if (clean(verse) || clean(commentary)) blocks.push({ verse: clean(verse), commentary: clean(commentary) });
    verse = ''; commentary = '';
  }
  function walk(node) {
    if (node.tagName === 'strong' || node.tagName === 'b') {
      const text = clean(content(node));
      if (text) { flush(); verse = text; }
      return;
    }
    if (node.nodeName === '#text') commentary += node.value;
    else if (node.tagName === 'br') commentary += ' ';
    else {
      for (const child of node.childNodes ?? []) walk(child);
      if (node.tagName === 'p') commentary += ' ';
    }
  }
  walk(root); flush();
  const result = blocks.filter((block) => block.verse || block.commentary.replace(/[\s。]/g, ''));
  if (!result.length || result.some((block) => /[�]|延伸阅读|友情链接|<script/i.test(block.verse + block.commentary))) throw new Error(`${label}: invalid commentary`);
  if (!allowNoCommentary && !result.some((block) => block.commentary)) throw new Error(`${label}: missing commentary`);
  return result;
}

async function loadChapter(number) {
  const url = `https://www.daodejing.org/${number}.html`;
  const cached = existing.find((chapter) => chapter.number === number && chapter.sourceUrl === url && chapter.suZhe?.length);
  if (cached) return { number, sourceUrl: url, wangBiSource, wangBi: wangBiChapters[number - 1], suZhe: cached.suZhe };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = new TextDecoder('gb18030').decode(await response.arrayBuffer());
      const wangStart = html.indexOf('[延伸阅读1]');
      const suStart = html.indexOf('[延伸阅读2]');
      const end = html.indexOf('<!-- InstanceEndEditable', suStart);
      if (wangStart < 0 || suStart < 0 || end < 0) throw new Error('Missing section boundaries');
      const afterHeading = (start) => html.indexOf('</p>', start) + 4;
      return { number, sourceUrl: url, wangBiSource,
        wangBi: wangBiChapters[number - 1],
        suZhe: parseCommentary(html.slice(afterHeading(suStart), end), `Chapter ${number} Su Zhe`),
      };
    } catch (error) { if (attempt === 2) throw new Error(`Chapter ${number}: ${error.message}`); }
  }
}

const chapters = [];
// Bounded concurrency to avoid overwhelming the reference site.
for (let offset = 0; offset < 81; offset += 4) {
  chapters.push(...await Promise.all(Array.from({ length: Math.min(4, 81 - offset) }, (_, i) => loadChapter(offset + i + 1))));
  console.log(`Imported ancient commentaries: ${chapters.length}/81`);
}
await writeFile(target, JSON.stringify(chapters, null, 2) + '\n');
console.log('Saved 81 chapters of public-domain commentaries. Modern translations and notes are authored separately.');
