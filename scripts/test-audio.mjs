import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { serveAudio } from '../src/worker/audio-range.ts';
import { AudioSeekGate } from '../src/scripts/audio-seek-gate.ts';
import { buildPinyinTimeline } from '../src/data/tao-pinyin.ts';

const bytes = Uint8Array.from({ length: 4097 }, (_, i) => i * 31 % 251);
let cancelled = 0;
const assets = { async fetch(request) {
  assert.equal(request.headers.has('range'), false, 'Fetch the full asset before slicing it');
  assert.equal(request.headers.has('if-range'), false);
  if (request.headers.has('if-none-match')) return new Response(null, { status: 304 });
  let offset = 0;
  return new Response(new ReadableStream({
    pull(controller) {
      if (offset === bytes.length) { controller.close(); return; }
      const end = Math.min(offset + 97, bytes.length);
      controller.enqueue(bytes.slice(offset, end)); offset = end;
    }, cancel() { cancelled++; },
  }), { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(bytes.length), ETag: '"recording-v1"', 'Last-Modified': 'Mon, 01 Dec 2025 00:00:00 GMT', 'Cache-Control': 'public, max-age=300' } });
} };
const request = (range, extra = {}, method = 'GET') => new Request('https://dudaodejing.com/audio/daodejing-xiaoxiao.mp3', { method, headers: { ...(range ? { Range: range } : {}), ...extra } });
for (const [range, start, end] of [
  ['bytes=0-1', 0, 1], ['bytes=2000-2100', 2000, 2100], ['bytes=3000-', 3000, 4096],
  ['bytes=-17', 4080, 4096], ['bytes=4090-9999', 4090, 4096], ['bytes=-9999', 0, 4096],
]) {
  const response = await serveAudio(request(range), assets);
  assert.equal(response.status, 206, range);
  assert.equal(response.headers.get('accept-ranges'), 'bytes');
  assert.equal(response.headers.get('content-range'), `bytes ${start}-${end}/${bytes.length}`);
  assert.equal(response.headers.get('content-length'), String(end - start + 1));
  assert.equal(response.headers.get('cache-control'), 'public, max-age=300');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes.slice(start, end + 1), range);
}
assert.ok(cancelled > 0, 'A completed early range should cancel the remaining asset stream');
for (const range of ['bytes=9999-', 'bytes=20-10', 'bytes=-0']) {
  const response = await serveAudio(request(range), assets);
  assert.equal(response.status, 416);
  assert.equal(response.headers.get('content-range'), `bytes */${bytes.length}`);
  assert.equal(await response.text(), '');
}
for (const [range, extra] of [[undefined, {}], ['bytes=0-1,4-5', {}], ['invalid', {}], ['bytes=0-1', { 'If-Range': '"old"' }], ['bytes=0-1', { 'If-Range': 'W/"recording-v1"' }]]) {
  const response = await serveAudio(request(range, extra), assets);
  assert.equal(response.status, 200);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
}
for (const validator of ['"recording-v1"', 'Tue, 02 Dec 2025 00:00:00 GMT']) {
  const response = await serveAudio(request('bytes=0-1', { 'If-Range': validator }), assets);
  assert.equal(response.status, 206);
  assert.equal((await response.arrayBuffer()).byteLength, 2);
}
const head = await serveAudio(request('bytes=0-1', {}, 'HEAD'), assets);
assert.equal(head.status, 200); assert.equal(await head.text(), '');
assert.equal(head.headers.get('content-length'), String(bytes.length));
assert.equal((await serveAudio(request('bytes=0-1', { 'If-None-Match': '"recording-v1"' }), assets)).status, 304);
for (const status of [404, 206]) {
  const response = await serveAudio(request('bytes=0-1'), { fetch: async () => new Response('passthrough', { status }) });
  assert.equal(response.status, status); assert.equal(await response.text(), 'passthrough');
}
const unknownLength = await serveAudio(request('bytes=2-4'), { fetch: async () => new Response(bytes) });
assert.equal(unknownLength.status, 206);
assert.deepEqual(new Uint8Array(await unknownLength.arrayBuffer()), bytes.slice(2, 5));

// Model a mobile media engine that initially ignores currentTime, then resets
// to zero on play. Metadata/seeked events alone must not permit wrong audio.
class MobileAudio extends EventTarget {
  readyState = 0; seeking = false; paused = true; muted = false;
  position = 0; acceptsSeek = false; assigned = [];
  get currentTime() { return this.position; }
  set currentTime(value) {
    this.assigned.push(value);
    if (this.acceptsSeek) { this.position = value; this.seeking = true; }
  }
  emit(type) { this.dispatchEvent(new Event(type)); }
  start() { this.position = 0; this.paused = false; this.emit('playing'); }
  pause() { this.paused = true; this.emit('pause'); }
  finish(time) { this.position = time; this.readyState = 2; this.seeking = false; this.emit('seeked'); }
}
const subtitles = await readFile(new URL('../public/audio/daodejing-xiaoxiao.srt', import.meta.url), 'utf8');
const timeline = buildPinyinTimeline(subtitles);
for (const number of [1, 49, 81]) {
  const audio = new MobileAudio(); let ready = 0;
  const gate = new AudioSeekGate(audio, () => ready++, () => assert.fail('Unexpected seek timeout'));
  const target = timeline.chapters[number - 1].start;
  gate.seek(target);
  assert.equal(audio.muted, true);
  audio.readyState = 1; audio.emit('loadedmetadata');
  assert.equal(gate.pending, true, 'Metadata alone does not prove positioning');
  audio.start();
  if (number !== 1) { audio.finish(0); assert.equal(audio.muted, true, 'Wrong first-chapter playback must stay silent'); assert.equal(ready, 0); }
  audio.acceptsSeek = true; audio.emit('canplay'); audio.finish(target);
  assert.equal(gate.pending, false); assert.equal(audio.muted, false); assert.equal(audio.currentTime, target); assert.equal(ready, 1);
  audio.pause(); gate.cancel();
}
{
  const audio = new MobileAudio(); audio.readyState = 2; audio.acceptsSeek = true;
  let ready = 0;
  const gate = new AudioSeekGate(audio, () => ready++, () => assert.fail('Unexpected timeout'));
  const a = timeline.chapters[48].start, b = timeline.chapters[80].start;
  gate.seek(a); audio.finish(a);
  assert.equal(gate.pending, true, 'Paused seeks stay gated until actual playback');
  gate.seek(b); audio.start(); audio.finish(a);
  assert.equal(gate.pending, true, 'A stale completion must not release the newer target');
  audio.finish(b); assert.equal(ready, 1); assert.equal(audio.muted, false);
  audio.pause(); gate.seek(a); gate.cancel(); audio.emit('canplay');
  assert.equal(gate.pending, false); assert.equal(audio.muted, false);
}
{
  const audio = new MobileAudio(); audio.muted = true;
  const gate = new AudioSeekGate(audio, () => {}, () => assert.fail('Unexpected timeout'));
  gate.seek(0); audio.start(); audio.finish(0);
  assert.equal(audio.muted, true, 'Preserve an existing mute preference'); gate.cancel();
}
{
  const audio = new MobileAudio(); let gate;
  const timeout = new Promise(resolve => { gate = new AudioSeekGate(audio, () => assert.fail('Unseekable audio must not be released'), resolve, 10); });
  gate.seek(timeline.chapters[48].start); audio.start();
  let watchdog;
  try { await Promise.race([timeout, new Promise((_, reject) => { watchdog = setTimeout(() => reject(new Error('Seek timeout did not stop playback')), 1500); })]); }
  finally { clearTimeout(watchdog); gate.cancel(); }
  assert.equal(audio.paused, true); assert.equal(audio.muted, false);
}
console.log('Audio regressions passed: byte-exact Range/206 responses, streaming, validators, cold mobile seeks to chapters 1/49/81, stale events, cancellation, mute preservation and safe timeout.');
