import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { parse } from 'parse5';
import { dailyReadingIndex, dailyReadingDateKey } from '../src/data/daily-reading.ts';
import { chapters } from '../src/data/chapters.ts';

for (const [date, number] of [
  ['2026-12-05T15:59:59Z',33], ['2026-12-05T16:00:00Z',34],
  ['2026-12-06T15:59:59Z',34], ['2026-12-06T16:00:00Z',35],
  ['2026-12-06T00:00:00+08:00',34],
  ['2026-12-31T15:59:59Z',59], ['2026-12-31T16:00:00Z',60],
  ['2027-01-22T15:59:59Z',81], ['2027-01-22T16:00:00Z',1],
  ['2027-01-23T16:00:00Z',2],
  ['2028-02-29T00:00:00+08:00',79], ['2028-03-01T00:00:00+08:00',80],
  ['2026-11-02T00:00:00+08:00',81], ['2026-11-03T00:00:00+08:00',1],
]) assert.equal(dailyReadingIndex(new Date(date)) + 1, number, date);
assert.equal(dailyReadingDateKey(new Date('2026-12-05T16:00:00Z')), '2026-12-06');
assert.equal(dailyReadingDateKey(new Date('2026-12-06T15:59:59Z')), '2026-12-06');

const pages = new Map(await Promise.all(['/en/', '/daily-tao/'].map(async path => [path, await readFile(new URL(`../dist${path}index.html`, import.meta.url), 'utf8')])));
const assetRequests = [];
const harness = `import worker, {rewriteDailyReading} from '../dist/server/index.js';
    export default {async fetch(request,env) {
      const date=request.headers.get('x-test-date');
      if (date) {
        const response=await env.ASSETS.fetch(request);
        return rewriteDailyReading(response,new Date(date));
      }
      return worker.fetch(request,env);
    }};`;
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: [
    {type:'ESModule',path:resolve('.astro/daily-test.mjs'),contents:harness},
    {type:'ESModule',path:resolve('dist/server/index.js')},
  ],
  compatibilityDate: '2026-11-04',
  serviceBindings: { ASSETS: async request => {
    assetRequests.push({method:request.method, headers:new Headers(request.headers)});
    const path = new URL(request.url).pathname;
    if (path.endsWith('.mp3')) return new Response('audio-range', {status:206, headers:{'Content-Range':'bytes 0-10/100'}});
    if (!pages.has(path)) return new Response('missing', {status:404});
    if (request.headers.has('if-none-match')) return new Response(null, {status:304});
    return new Response(pages.get(path), {headers:{'Content-Type':'text/html; charset=utf-8','ETag':'"build-time"','Last-Modified':'Mon, 01 Dec 2025 00:00:00 GMT','Cache-Control':'public, max-age=86400'}});
  } },
}));
const walk = (node, predicate) => [...(predicate(node)?[node]:[]), ...(node.childNodes||[]).flatMap(child=>walk(child,predicate))];
const attr = (node,key) => node.attrs?.find(item=>item.name===key)?.value;
const content = node => node.nodeName==='#text' ? node.value : (node.childNodes||[]).map(content).join('');
const field = (doc,key) => walk(doc,node=>attr(node,'data-daily-field')===key).map(content);
const link = (doc,key) => walk(doc,node=>attr(node,'data-daily-link')===key).map(node=>attr(node,'href'));

try {
  // Exercise the real workerd HTMLRewriter against built HTML, including a cycle
  // rollover, year rollover, leap day and the final second before midnight.
  for (const date of ['2026-12-06T00:00:00+08:00','2026-12-06T23:59:59+08:00','2026-12-07T00:00:00+08:00','2026-12-31T23:59:59+08:00','2027-01-01T00:00:00+08:00','2027-01-22T23:59:59+08:00','2027-01-23T00:00:00+08:00','2028-02-29T00:00:00+08:00']) {
    const now=new Date(date), chapter=chapters[dailyReadingIndex(now)];
    const yesterday=chapters[dailyReadingIndex(new Date(now.getTime()-86400000))];
    const tomorrow=chapters[dailyReadingIndex(new Date(now.getTime()+86400000))];
    for (const path of pages.keys()) {
      const response=await mf.dispatchFetch(`https://dudaodejing.com${path}`,{headers:{'x-test-date':date}});
      assert.equal(response.status,200);
      assert.equal(response.headers.get('x-readtao-reading-date'),date.slice(0,10));
      assert.equal(response.headers.get('etag'),null);
      assert.equal(response.headers.get('last-modified'),null);
      assert.equal(response.headers.get('content-length'),null);
      if (date.includes('23:59:59')) assert.match(response.headers.get('cache-control'),/max-age=1,/);
      const doc=parse(await response.text());
      assert.ok(field(doc,'number').every(number=>number===String(chapter.number)));
      assert.deepEqual(field(doc,'english'),[chapter.plainEnglish]);
      assert.deepEqual(link(doc,'full'),[`/tao-te-ching/${chapter.slug}/`]);
      if (path==='/daily-tao/') {
        if (date.startsWith('2026-12-06')) assert.deepEqual(field(doc,'date'),['December 6, 2026']);
        assert.deepEqual(field(doc,'chinese'),[chapter.chinese]);
        assert.deepEqual(field(doc,'title'),[chapter.title]);
        assert.deepEqual(link(doc,'chinese'),[`/zh/daodejing/${chapter.number}/`]);
        assert.deepEqual(link(doc,'previous'),[`/tao-te-ching/${yesterday.slug}/`]);
        assert.deepEqual(link(doc,'next'),[`/tao-te-ching/${tomorrow.slug}/`]);
      }
    }
  }
  for (const agent of ['Googlebot','Mozilla/5.0']) {
    const response=await mf.dispatchFetch('https://dudaodejing.com/daily-tao/',{headers:{'User-Agent':agent,'If-None-Match':'"build-time"','If-Modified-Since':'Mon, 01 Dec 2025 00:00:00 GMT','Range':'bytes=0-10'}});
    assert.equal(response.status,200,'Old conditional or Range requests must still receive a complete current reading');
    assert.equal(assetRequests.at(-1).headers.has('if-none-match'),false);
    assert.equal(assetRequests.at(-1).headers.has('if-modified-since'),false);
    assert.equal(assetRequests.at(-1).headers.has('range'),false);
    const doc=parse(await response.text());
    assert.deepEqual(field(doc,'number'),Array(2).fill(String(chapters[dailyReadingIndex()].number)));
  }
  const head=await mf.dispatchFetch('https://dudaodejing.com/daily-tao/',{method:'HEAD'});
  assert.equal(head.status,200); assert.equal(await head.text(),'');
  assert.ok(head.headers.get('x-readtao-reading-date'));
  const missing=await mf.dispatchFetch('https://dudaodejing.com/missing-page/');
  assert.equal(missing.status,404);
  const audio=await mf.dispatchFetch('https://dudaodejing.com/audio/test.mp3',{headers:{Range:'bytes=0-10'}});
  assert.equal(audio.status,206); assert.equal(audio.headers.get('content-range'),'bytes 0-10/100');
  assert.equal(await audio.text(),'audio-range');
  console.log('Daily reading tests passed: Chapter 34 anchor, China midnight, 81-to-1 wrap, leap days, year continuity, HTML rewriting, crawler parity, cache validators, HEAD and audio Range passthrough.');
} finally { await mf.dispose(); }
