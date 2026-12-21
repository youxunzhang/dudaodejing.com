import assert from 'node:assert/strict';
import { parse } from 'parse5';
import { dailyReadingIndex, dailyReadingDateKey } from '../src/data/daily-reading.ts';

const origin = 'https://dudaodejing.com';
const failures = [];
const walk = (node, predicate) => [...(predicate(node) ? [node] : []), ...(node.childNodes || []).flatMap((child) => walk(child, predicate))];
const attr = (node, key) => node.attrs?.find((item) => item.name === key)?.value;
const samples = ['/', '/zh/explore/', '/daily-tao/', '/topics/desire/', '/en/', '/tao-te-ching/', '/zh/daodejing/', '/tao-te-ching/chapter-37/', '/zh/daodejing/37/', '/zh/daodejing/81/', '/zh/qingjing-jing/', '/zh/classics/', '/zh/compare/?chapter=19'];

const results = await Promise.allSettled(samples.map(async (path) => {
  const started = new Date();
  const response = await fetch(origin + path);
  assert.equal(response.status, 200, `${path}: expected HTTP 200`);
  const doc = parse(await response.text());
  const canonical = walk(doc, (node) => node.tagName === 'link' && attr(node, 'rel') === 'canonical');
  assert.equal(canonical.length, 1, `${path}: duplicate/missing canonical`);
  assert.equal(attr(canonical[0], 'href'), origin + new URL(path, origin).pathname, `${path}: incorrect canonical`);
  if (path === '/') {
    assert.equal(walk(doc, node => attr(node, 'data-chapter-link') !== undefined).length, 81, 'Homepage must expose all 81 chapter choices');
  }
  if (path === '/en/' || path === '/daily-tao/') {
    const readingDate = response.headers.get('x-readtao-reading-date');
    assert.match(readingDate || '', /^\d{4}-\d{2}-\d{2}$/, `${path}: missing edge daily reading date`);
    assert.ok([dailyReadingDateKey(started), dailyReadingDateKey()].includes(readingDate), `${path}: stale reading date`);
    const number = String(dailyReadingIndex(new Date(`${readingDate}T12:00:00+08:00`)) + 1);
    const numbers = walk(doc, node => attr(node, 'data-daily-field') === 'number');
    assert.ok(numbers.length, `${path}: missing daily reading`);
    for (const node of numbers) assert.equal(node.childNodes.map(child => child.value || '').join(''), number, `${path}: stale chapter`);
    assert.equal(response.headers.get('etag'), null, `${path}: static ETag must not survive rewriting`);
  }
  if (path === '/topics/desire/') for (const number of [12,19,44,46]) {
    assert.ok(walk(doc, node => attr(node, 'id') === `chapter-${number}`).length, `${path}: missing guided passage ${number}`);
  }
  if (path.endsWith('37/')) {
    assert.equal(walk(doc, (node) => node.tagName === 'link' && attr(node, 'hreflang')).length, 3, `${path}: missing chapter language variants`);
  }
  console.log(`OK ${path}: HTTP 200 and canonical`);
}));
for (const result of results) if (result.status === 'rejected') failures.push(result.reason.message);

// A browser viewport test cannot catch an edge server ignoring byte ranges.
// Probe the actual MP3 response used by mobile media engines before sign-off.
for (const [start, end] of [[0, 1], [6_000_000, 6_001_023]]) {
  const response = await fetch(`${origin}/audio/daodejing-xiaoxiao.mp3`, { headers: { Range: `bytes=${start}-${end}` } });
  if (response.status !== 206) {
    await response.body?.cancel();
    failures.push(`Audio bytes=${start}-${end}: expected 206, got ${response.status}; chapter seeking is unreliable`);
    continue;
  }
  if (!response.headers.get('content-range')?.startsWith(`bytes ${start}-${end}/`) || (await response.arrayBuffer()).byteLength !== end - start + 1) {
    failures.push(`Audio bytes=${start}-${end}: incorrect range headers or byte count`);
  } else console.log(`OK audio bytes=${start}-${end}: HTTP 206 and correct byte count`);
}

const httpResponse = await fetch('http://dudaodejing.com/', { redirect: 'manual' });
if (![301, 308].includes(httpResponse.status) || httpResponse.headers.get('location') !== `${origin}/`) {
  failures.push('HTTP homepage must permanently redirect to HTTPS');
}

for (const path of ['/index.html', '/zh/', '/zh/index.html', '/zh/reader/', '/zh/reader/index.html', '/tao-te-ching/chapter-1']) {
  const response = await fetch(origin + path, { redirect: 'manual' });
  const target = path.startsWith('/zh/') ? '/' : path.endsWith('index.html') ? path.slice(0, -'index.html'.length) : `${path}/`;
  if (response.status !== 308 || new URL(response.headers.get('location') || '/', origin).href !== origin + target) failures.push(`${path}: expected permanent redirect to ${target}`);
}
const missing = await fetch(`${origin}/seo-check-missing-page/`);
if (missing.status !== 404) failures.push('Missing page must return HTTP 404');
const sitemap = await fetch(`${origin}/sitemap-index.xml`);
if (sitemap.status !== 200 || !(await sitemap.text()).includes(`${origin}/sitemap-0.xml`)) failures.push('Sitemap index unavailable');

const robotsResponse = await fetch(`${origin}/robots.txt`);
const robots = await robotsResponse.text();
if (robotsResponse.status !== 200) failures.push('robots.txt unavailable');
// Check the actual edge response, not just public/robots.txt: Cloudflare can
// prepend bot-specific blocks that override an origin wildcard Allow rule.
const groups = [];
let group = { agents: [], rules: [] };
for (const raw of robots.split(/\r?\n/)) {
  const line = raw.replace(/#.*$/, '').trim();
  const match = line.match(/^(user-agent|allow|disallow)\s*:\s*(.*)$/i);
  if (!match) continue;
  const [, field, value] = match;
  if (field.toLowerCase() === 'user-agent') {
    if (group.rules.length) { groups.push(group); group = { agents: [], rules: [] }; }
    group.agents.push(value.toLowerCase());
  } else group.rules.push({ field: field.toLowerCase(), value });
}
groups.push(group);
for (const bot of ['Googlebot', 'Bingbot', 'Baiduspider', 'PetalBot']) {
  const specific = groups.filter((item) => item.agents.includes(bot.toLowerCase()));
  const active = specific.length ? specific : groups.filter((item) => item.agents.includes('*'));
  const rules = active.flatMap((item) => item.rules).filter((rule) => ['/', '/*', '/$'].includes(rule.value));
  const blocked = rules.some((rule) => rule.field === 'disallow') && !rules.some((rule) => rule.field === 'allow');
  if (blocked) failures.push(`robots.txt blocks ${bot}; review Cloudflare AI Crawler policies / Bot Preference Sync`);
  else console.log(`OK robots.txt allows ${bot} at site root`);
}
if (failures.length) {
  console.error(`Live SEO check found ${failures.length} issue(s):\n${failures.map((error) => `- ${error}`).join('\n')}`);
  process.exitCode = 1;
} else console.log('Live SEO checks passed.');
