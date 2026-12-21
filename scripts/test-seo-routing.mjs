import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse } from 'parse5';
import worker from '../dist/server/index.js';
import { localeAlternates, counterpartHref } from '../src/data/seo-locales.ts';

for (const [input, target] of [
  ['https://dudaodejing.com/zh/reader/', 'https://dudaodejing.com/'],
  ['http://dudaodejing.com/zh/reader/index.html?ref=bookmark', 'https://dudaodejing.com/?ref=bookmark'],
  ['https://dudaodejing.com/zh/reader', 'https://dudaodejing.com/'],
  ['http://dudaodejing.com/', 'https://dudaodejing.com/'],
  ['http://dudaodejing.com/zh/index.html?ref=test', 'https://dudaodejing.com/?ref=test'],
  ['http://dudaodejing.com/zh/daodejing/37?utm_source=test', 'https://dudaodejing.com/zh/daodejing/37/?utm_source=test'],
  ['http://dudaodejing.com/audio/test.mp3', 'https://dudaodejing.com/audio/test.mp3'],
  ['https://dudaodejing.com/zh/index.html?chapter=1', 'https://dudaodejing.com/?chapter=1'],
  ['https://dudaodejing.com/zh', 'https://dudaodejing.com/'],
  ['https://dudaodejing.com/zh/?ref=test', 'https://dudaodejing.com/?ref=test'],
  ['https://dudaodejing.com/en', 'https://dudaodejing.com/en/'],
  ['https://dudaodejing.com/index.html', 'https://dudaodejing.com/'],
  ['https://dudaodejing.com/zh/daodejing/37?utm_source=test', 'https://dudaodejing.com/zh/daodejing/37/?utm_source=test'],
]) {
  const response = await worker.fetch(new Request(input), { ASSETS: { fetch: () => { throw new Error('Redirect must precede asset lookup'); } } });
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('location'), target);
}
for (const path of ['/zh/daodejing/37/', '/audio/qingjing-jing-xiaoxiao.mp3', '/missing-page/']) {
  const response = await worker.fetch(new Request(`https://dudaodejing.com${path}`), { ASSETS: { fetch: (request) => new Response(new URL(request.url).pathname, { status: 404 }) } });
  assert.equal(await response.text(), path);
  assert.equal(response.status, 404, 'Asset response statuses must be preserved');
}
for (let number = 1; number <= 81; number += 1) {
  const english = `/tao-te-ching/chapter-${number}/`;
  const chinese = `/zh/daodejing/${number}/`;
  assert.deepEqual(localeAlternates(english), localeAlternates(chinese));
  assert.equal(counterpartHref(english, false), chinese);
  assert.equal(counterpartHref(chinese, true), english);
}
for (const path of ['/zh/classics/', '/zh/daodejing/0/', '/zh/daodejing/82/']) assert.deepEqual(localeAlternates(path), []);
console.log('SEO routing tests passed: permanent redirects, query preservation, asset status passthrough, and all 81 chapter language pairs.');

// Validate the built pages as well as the edge redirects: a root request must
// serve Chinese directly, and the English switch must never return to Chinese.
const nodes = (node, predicate) => [...(predicate(node) ? [node] : []), ...(node.childNodes || []).flatMap(child => nodes(child, predicate))];
const attr = (node, key) => node.attrs?.find(item => item.name === key)?.value;
for (const [path, lang, counterpart] of [['/', 'zh-CN', '/en/'], ['/en/', 'en', '/']]) {
  const html = await readFile(new URL(`../dist${path}index.html`, import.meta.url), 'utf8');
  const doc = parse(html);
  assert.equal(attr(nodes(doc, node => node.tagName === 'html')[0], 'lang'), lang);
  assert.equal(attr(nodes(doc, node => attr(node, 'rel') === 'canonical')[0], 'href'), `https://dudaodejing.com${path}`);
  assert.equal(attr(nodes(doc, node => attr(node, 'class') === 'language-link')[0], 'href'), counterpart);
  assert.equal(attr(nodes(doc, node => attr(node, 'hreflang') === 'x-default')[0], 'href'), 'https://dudaodejing.com/');
  const response = await worker.fetch(new Request(`https://dudaodejing.com${path}`), { ASSETS: { fetch: () => new Response(html) } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('location'), null);
}
assert.deepEqual(localeAlternates('/'), localeAlternates('/en/'));
assert.equal(counterpartHref('/', true), '/en/');
assert.equal(counterpartHref('/en/', false), '/');
assert.equal(counterpartHref('/zh/classics/', true), '/en/');
console.log('Chinese default homepage, English homepage, canonical URLs and language switches passed.');

const homepage = parse(await readFile(new URL('../dist/index.html', import.meta.url), 'utf8'));
assert.equal(nodes(homepage, node => attr(node, 'id') === 'chapter-reader').length, 1, 'Root must serve the chapter reader directly');
assert.equal(nodes(homepage, node => attr(node, 'data-reader-chapter') !== undefined).length, 81, 'All 81 chapters must remain available on the homepage');
assert.equal(nodes(homepage, node => attr(node, 'data-chapter-link') !== undefined).length, 81);
assert.ok(nodes(homepage, node => attr(node, 'href') === '/zh/explore/').length, 'Site directory must remain discoverable');
console.log('Root chapter reader, all 81 chapter choices and legacy reader redirects passed.');
