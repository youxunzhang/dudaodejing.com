import { liveSegmentAt, type LiveReading } from '../data/live-reading';
const data=JSON.parse(document.querySelector('#live-data')!.textContent!) as LiveReading & {simplified:string[]};
const audio=document.querySelector<HTMLAudioElement>('#live-audio')!;
const play=document.querySelector<HTMLButtonElement>('#live-play')!;
const status=document.querySelector<HTMLElement>('#live-status')!;
const screen=document.querySelector<HTMLElement>('#live-screen')!;
const area=document.querySelector<HTMLElement>('#text-area')!;
const text=document.querySelector<HTMLElement>('#projection-text')!;
const chapter=document.querySelector<HTMLSelectElement>('#live-chapter')!;
const progress=document.querySelector<HTMLInputElement>('#live-progress')!;
const script=document.querySelector<HTMLSelectElement>('#live-script')!;
const size=document.querySelector<HTMLInputElement>('#live-size')!;
const rate=document.querySelector<HTMLSelectElement>('#live-rate')!;
const layout=document.querySelector<HTMLSelectElement>('#live-layout')!;
const theme=document.querySelector<HTMLSelectElement>('#live-theme')!;
const loop=document.querySelector<HTMLInputElement>('#live-loop')!;
const awake=document.querySelector<HTMLInputElement>('#live-awake')!;
const fullscreen=document.querySelector<HTMLButtonElement>('#live-fullscreen')!;
const starts=data.segments.map(segment=>segment.start);
let current=-1, currentPage=-1;
let wakeLock: WakeLockSentinel | null=null;
let wakePending=false;
const digits=['零','一','二','三','四','五','六','七','八','九'];
const numberLabel=(n:number):string=>n<10?digits[n]:n<20?`十${n%10?digits[n%10]:''}`:`${digits[Math.floor(n/10)]}十${n%10?digits[n%10]:''}`;
const clock=(n:number)=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(Math.floor(n%60)).padStart(2,'0')}`;
const save=()=>{try{localStorage.setItem('readtao:live-settings',JSON.stringify({size:size.value,rate:rate.value,script:script.value,layout:layout.value,theme:theme.value}));}catch{}};
// Loop is intentionally on for each new live session, regardless of normal-reader settings.
try {
  const saved=JSON.parse(localStorage.getItem('readtao:live-settings')||'{}');
  for(const [control,key] of [[size,'size'],[rate,'rate'],[script,'script'],[layout,'layout'],[theme,'theme']] as const) {
    if(typeof saved[key]!=='string')continue;
    if(control instanceof HTMLSelectElement) {if(Array.from(control.options).some(option=>option.value===saved[key]))control.value=saved[key];}
    else if(Number(saved[key])>=28 && Number(saved[key])<=96) control.value=saved[key];
  }
}catch{}

function fitText() {
  if(!area.clientHeight || !area.clientWidth)return;
  // A binary search avoids dozens of layout passes at every subtitle page turn.
  let low=12, high=Number(size.value), best=12;
  while(low<=high) {
    const font=Math.floor((low+high)/2);
    text.style.fontSize=`${font}px`;
    if(text.scrollHeight<=area.clientHeight && text.scrollWidth<=area.clientWidth){best=font;low=font+1;}
    else high=font-1;
  }
  text.style.fontSize=`${best}px`;
}
function render(force=false) {
  const index=liveSegmentAt(starts,audio.currentTime);
  const item=data.segments[index];
  if(force || item.page!==currentPage) {
    const spans=data.pages[item.page].map(i=>{
      const span=document.createElement('span');span.dataset.liveSegment=String(i);
      span.textContent=script.value==='traditional'?data.segments[i].text:data.simplified[i];
      return span;
    });
    text.replaceChildren(...spans);currentPage=item.page;
    text.lang=script.value==='traditional'?'zh-Hant':'zh-Hans';
    fitText();
  }
  if(force || index!==current) {
    current=index;
    text.querySelectorAll<HTMLElement>('span').forEach(span=>span.classList.toggle('active',Number(span.dataset.liveSegment)===index));
    document.querySelector('#screen-chapter')!.textContent=`第${numberLabel(item.chapter)}章`;
    document.querySelector('#screen-position')!.textContent=`${String(item.chapter).padStart(2,'0')} / 81`;
    chapter.value=String(item.chapter-1);
    document.querySelector<HTMLButtonElement>('#live-prev')!.disabled=item.chapter===1;
    document.querySelector<HTMLButtonElement>('#live-next')!.disabled=item.chapter===81;
  }
  progress.value=String(audio.currentTime);
  document.querySelector('#live-time')!.textContent=`${clock(audio.currentTime)} / ${clock(Number.isFinite(audio.duration)?audio.duration:1767)}`;
}
async function keepAwake() {
  if(!awake.checked || audio.paused || document.visibilityState!=='visible' || wakeLock || wakePending || !navigator.wakeLock)return;
  wakePending=true;
  try {
    const lock=await navigator.wakeLock.request('screen');
    if(audio.paused || !awake.checked) {await lock.release();return;}
    wakeLock=lock;
    lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});
  }catch{}finally{wakePending=false;}
}
async function releaseAwake(){const lock=wakeLock;wakeLock=null;await lock?.release().catch(()=>{});}
async function startPlayback() {
  status.textContent='正在准备朗读…';
  try{await audio.play();}catch{status.textContent='播放未能开始，请再次点击播放；也请检查网络与音量。';}
}
function jump(number:number) {
  const index=data.chapterStarts[Math.max(0,Math.min(80,number))];
  audio.currentTime=data.segments[index].start;
  render(true);
}
async function toggleFullscreen() {
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(screen.requestFullscreen)await screen.requestFullscreen();
    else throw new Error('unavailable');
  }catch{document.querySelector('#fullscreen-hint')!.textContent='可使用浏览器的全屏功能，或调整窗口大小后拍摄。';}
}
play.addEventListener('click',()=>{if(audio.paused){if(audio.ended)jump(0);void startPlayback();}else audio.pause();});
chapter.addEventListener('change',()=>jump(Number(chapter.value)));
document.querySelector('#live-prev')!.addEventListener('click',()=>jump(Number(chapter.value)-1));
document.querySelector('#live-next')!.addEventListener('click',()=>jump(Number(chapter.value)+1));
progress.addEventListener('input',()=>{audio.currentTime=Number(progress.value);render();});
rate.addEventListener('change',()=>{audio.playbackRate=Number(rate.value);save();});
script.addEventListener('change',()=>{render(true);save();});
size.addEventListener('input',()=>{document.querySelector('#size-label')!.textContent=size.value;fitText();save();});
layout.addEventListener('change',()=>{
  screen.dataset.layout=layout.value;
  document.querySelector('#layout-label')!.textContent=layout.value==='portrait'?'9:16 竖屏取景':'16:9 横屏取景';
  requestAnimationFrame(fitText);save();
});
theme.addEventListener('change',()=>{screen.dataset.theme=theme.value;save();});
loop.addEventListener('change',()=>{audio.loop=loop.checked;document.querySelector('#screen-mode')!.textContent=loop.checked?'八十一章 · 循环共读':'八十一章 · 连续共读';});
awake.addEventListener('change',()=>{if(awake.checked)void keepAwake();else void releaseAwake();});
fullscreen.addEventListener('click',()=>void toggleFullscreen());
document.addEventListener('fullscreenchange',()=>{fullscreen.textContent=document.fullscreenElement?'退出全屏':'⛶ 全屏取景';requestAnimationFrame(fitText);});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && document.fullscreenElement){void document.exitFullscreen().catch(()=>{});return;}
  if((event.target as HTMLElement)?.closest('input,select,textarea') || event.ctrlKey || event.metaKey || event.altKey)return;
  if(event.code==='Space' && !(event.target as HTMLElement)?.closest('button,a')){event.preventDefault();play.click();}
  if(event.key.toLowerCase()==='f'){event.preventDefault();void toggleFullscreen();}
});
audio.addEventListener('timeupdate',()=>render());
audio.addEventListener('seeked',()=>render());
audio.addEventListener('loadedmetadata',()=>{progress.max=String(audio.duration);render();});
audio.addEventListener('play',()=>{play.textContent='Ⅱ 暂停共读';status.textContent='正在播放 · 经文随声音同步';void keepAwake();});
audio.addEventListener('pause',()=>{play.textContent='▶ 继续共读';status.textContent='已暂停 · 点击继续';void releaseAwake();});
audio.addEventListener('waiting',()=>{status.textContent='音频缓冲中，请稍候…';});
audio.addEventListener('playing',()=>{status.textContent='正在播放 · 经文随声音同步';});
audio.addEventListener('ended',()=>{status.textContent='八十一章播放完毕 · 点击可从第一章再听';void releaseAwake();});
audio.addEventListener('error',()=>{status.textContent='音频暂时无法加载，请检查网络后刷新重试。';});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void keepAwake();});
window.addEventListener('pagehide',()=>void releaseAwake());
new ResizeObserver(fitText).observe(area);
screen.dataset.layout=layout.value;screen.dataset.theme=theme.value;
document.querySelector('#layout-label')!.textContent=layout.value==='portrait'?'9:16 竖屏取景':'16:9 横屏取景';
document.querySelector('#size-label')!.textContent=size.value;
audio.playbackRate=Number(rate.value);audio.loop=true;
render(true);
