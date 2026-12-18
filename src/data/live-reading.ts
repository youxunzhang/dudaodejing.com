export interface LiveSegment { chapter: number; text: string; start: number; end: number; page: number }
export interface LiveReading { segments: LiveSegment[]; pages: number[][]; chapterStarts: number[] }
// Match spoken characters; punctuation varies slightly in the recording's SRT.
const normalize = (text: string) => Array.from(text).filter(character=>/\p{Script=Han}/u.test(character)).join('');
const seconds = (time: string) => {
  const [h,m,s] = time.replace(',', '.').split(':').map(Number);
  return h * 3600 + m * 60 + s;
};

// Match each displayed phrase to the recording's existing transcript. Build
// failures are preferable to silently showing a different chapter from the audio.
export function buildLiveReading(texts: readonly string[], srt: string): LiveReading {
  const cues = srt.trim().split(/\r?\n\r?\n/).map(block => {
    const lines = block.split(/\r?\n/);
    const match = lines[1]?.match(/([\d:,]+)\s+-->\s+([\d:,]+)/);
    if (!match) throw new Error('Invalid recording subtitle');
    return { start: seconds(match[1]), end: seconds(match[2]), text: normalize(lines.slice(2).join('')) };
  });
  const fullText = texts.map(normalize).join('');
  if (cues.map(cue=>cue.text).join('') !== fullText) throw new Error('Recording transcript differs from the displayed text');
  let cursor=0;
  const timedCues=cues.map(cue=>{const from=cursor;cursor+=cue.text.length;return {...cue,from,to:cursor};});
  const segments: LiveSegment[]=[];
  const pages: number[][]=[];
  const chapterStarts: number[]=[];
  let character=0, cueIndex=0;
  for (const [chapterIndex,text] of texts.entries()) {
    chapterStarts.push(segments.length);
    let page: number[]=[];
    let pageLength=0;
    for (const phrase of text.replace(/\s/g,'').match(/[^，。；！？,]+[，。；！？,]?[」』”’]?/g)||[]) {
      while(cueIndex+1<timedCues.length && character>=timedCues[cueIndex].to) cueIndex++;
      const cue=timedCues[cueIndex];
      const start=cue.start+(character-cue.from)/cue.text.length*(cue.end-cue.start);
      if(page.length && pageLength+phrase.length>34) {pages.push(page);page=[];pageLength=0;}
      const index=segments.length;
      segments.push({chapter:chapterIndex+1,text:phrase,start,end:0,page:pages.length});
      page.push(index);pageLength+=phrase.length;character+=normalize(phrase).length;
    }
    if(page.length) pages.push(page);
  }
  segments.forEach((segment,index)=>segment.end=segments[index+1]?.start ?? cues.at(-1)!.end);
  return {segments,pages,chapterStarts};
}

export function liveSegmentAt(starts: readonly number[], time: number): number {
  let low=0, high=starts.length-1;
  while(low<high) { const mid=Math.ceil((low+high)/2); if(starts[mid]<=time) low=mid;else high=mid-1; }
  return low;
}
