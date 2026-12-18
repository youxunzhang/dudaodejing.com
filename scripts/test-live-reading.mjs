import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readerTexts} from '../src/data/reader-texts.ts';
import {buildLiveReading,liveSegmentAt} from '../src/data/live-reading.ts';
import {buildPinyinTimeline} from '../src/data/tao-pinyin.ts';
const srt=await readFile(new URL('../public/audio/daodejing-xiaoxiao.srt',import.meta.url),'utf8');
const data=buildLiveReading(readerTexts,srt), reference=buildPinyinTimeline(srt);
assert.equal(data.chapterStarts.length,81);
assert.equal(data.segments.length,reference.segments.length);
assert.deepEqual(data.segments.map(item=>item.start),reference.segments.map(item=>item.start));
const starts=data.segments.map(item=>item.start);
for(let n=1;n<=81;n++) {
  assert.equal(data.segments.filter(item=>item.chapter===n).map(item=>item.text).join(''),readerTexts[n-1].replace(/\s/g,''));
  assert.equal(data.segments[liveSegmentAt(starts,starts[data.chapterStarts[n-1]])].chapter,n);
}
for(const [index,item] of data.segments.entries()) {
  assert.ok(Number.isFinite(item.start) && item.end>item.start);
  assert.equal(liveSegmentAt(starts,item.start+.00001),index);
}
for(const [page,indices] of data.pages.entries()) {
  assert.equal(new Set(indices.map(i=>data.segments[i].chapter)).size,1,'A page must not cross chapter boundaries');
  for(const i of indices)assert.equal(data.segments[i].page,page);
}
assert.deepEqual(data.pages.flat(),data.segments.map((_,i)=>i));
assert.equal(liveSegmentAt(starts,0),0,'Native loop must return the display to Chapter 1');
assert.equal(liveSegmentAt(starts,1767),data.segments.length-1);
assert.throws(()=>buildLiveReading(readerTexts,srt.replace('道可道','错可错')),/differs/);
console.log(`Live reading verified: 81 chapters, ${data.segments.length} synchronized phrases, ${data.pages.length} fixed pages and recording wrap.`);
