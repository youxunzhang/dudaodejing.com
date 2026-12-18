import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import { localeAlternates, counterpartHref } from '../src/data/seo-locales.ts';

for (const [input, target] of [
  ['http://www.readtao.com/zh/index.html?chapter=1', 'https://readtao.com/zh/?chapter=1'],
  ['https://readtao.com/index.html', 'https://readtao.com/'],
  ['https://readtao.com/zh/daodejing/37?utm_source=test', 'https://readtao.com/zh/daodejing/37/?utm_source=test'],
]) {
  const response = await worker.fetch(new Request(input), { ASSETS: { fetch: () => { throw new Error('Redirect must precede asset lookup'); } } });
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('location'), target);
}
for (const path of ['/zh/daodejing/37/', '/audio/qingjing-jing-xiaoxiao.mp3', '/missing-page/']) {
  const response = await worker.fetch(new Request(`https://readtao.com${path}`), { ASSETS: { fetch: (request) => new Response(new URL(request.url).pathname, { status: 404 }) } });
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
