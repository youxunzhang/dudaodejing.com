import type { Storybook } from '../data/yinian';
import { drawCard } from './yinian-card';
import { AudioSeekGate } from './audio-seek-gate';

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const { levels, dictionary, exceptions }: Storybook = JSON.parse(get('book').textContent!);
const narrationTracks: Record<string, string> = JSON.parse(get('narration-tracks').textContent!);
type Role = 'boy' | 'girl';
type Progress = {
  role?: Role;
  name: string;
  last: number;
  pinyin: boolean;
  endings: Record<number, string[]>;
};
const storageKey = 'yinian-v1';
const roleNames = { girl: '冰雪公主', boy: '青衣道童' };
const game = get('game'), scene = get('scene'), back = get('back');
const voice = get('voice'), phonetic = get('phonetic');
const narrationAudio = get<HTMLAudioElement>('narration');
const reading = get<HTMLAudioElement>('reading'), drawer = get<HTMLDialogElement>('drawer');
const positions = [0, 1, 2, 5, 4, 3, 6, 7, 8];
const letters = ['甲', '乙', '丙'];
let timer = 0;
function message(text: string) {
  clearTimeout(timer);
  get('message').textContent = text;
  timer = window.setTimeout(() => get('message').textContent = '', 3400);
}

function restore(): Progress {
  const p: Progress = { name: '', last: 1, pinyin: false, endings: {} };
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (data.role === 'boy' || data.role === 'girl') p.role = data.role;
    if (typeof data.name === 'string') p.name = data.name.slice(0, 8);
    if (Number.isInteger(data.last) && levels[data.last - 1]) p.last = data.last;
    p.pinyin = data.pinyin === true;
    for (const { n } of levels) {
      const values = data.endings?.[n];
      if (Array.isArray(values)) {
        const paths = values.filter(v => typeof v === 'string' && /^[012]{2}$/.test(v));
        if (paths.length) p.endings[n] = [...new Set<string>(paths)];
      }
    }
  } catch { /* Browsers may block storage. Keep this session playable. */ }
  return p;
}
const progress = restore();
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(progress)); }
  catch { message('浏览器暂时不能保存，离开后进度可能丢失。'); }
}
let current = levels[progress.last - 1];
let page = Math.floor((progress.last - 1) / 9);
let role = progress.role || 'girl';
let previous = 'home';
let narrationView = 'home';
let first = 0;
let audioEnd = 0;
let playId = 0;
let boundary = 0;
let narrationPlaying = false;
let returnTo = '';

function stopSound() {
  playId++;
  narrationPlaying = false;
  if (narrationAudio.hasAttribute('src')) {
    narrationAudio.pause();
    narrationAudio.removeAttribute('src');
    narrationAudio.load();
  }
  voice.setAttribute('aria-pressed', 'false');
  window.clearTimeout(boundary);
  reading.pause();
  gate.cancel();
  audioEnd = 0;
  const btn = document.querySelector('[data-action="listen"]');
  if (btn) btn.textContent = '听本章';
}
function narrationError() {
  stopSound();
  message('故事音频暂时无法播放，请检查网络后重试。');
}
narrationAudio.onended = () => {
  if (narrationPlaying && narrationAudio.ended) stopSound();
};
narrationAudio.onerror = () => {
  if (narrationPlaying && narrationAudio.error) narrationError();
};
voice.onclick = async () => {
  const wasSpeaking = narrationPlaying;
  stopSound();
  if (wasSpeaking) return;
  const url = narrationTracks[narrationView];
  if (!url) return narrationError();
  const request = playId;
  narrationPlaying = true;
  voice.setAttribute('aria-pressed', 'true');
  // Astro's dev router applies trailingSlash to endpoints. Production serves MP3 files.
  narrationAudio.src = import.meta.env.DEV ? url + '/' : url;
  try {
    // Start directly from the user's click so mobile browsers allow playback.
    await narrationAudio.play();
  } catch {
    if (request === playId) narrationError();
  }
};
function audioError() {
  stopSound();
  message('暂时无法定位这段录音，可点“读原文”进入跟读页。');
}
function checkBoundary() {
  if (!audioEnd || gate.pending || reading.paused) return;
  const left = audioEnd - reading.currentTime;
  window.clearTimeout(boundary);
  if (left < .015) stopSound();
  else boundary = window.setTimeout(checkBoundary, left * 1000);
}
const gate = new AudioSeekGate(reading, checkBoundary, audioError);
reading.ontimeupdate = checkBoundary;
reading.onended = () => {
  if (audioEnd && reading.ended) stopSound();
};
async function listen(btn: HTMLElement) {
  const wasPlaying = !!audioEnd;
  stopSound();
  if (wasPlaying) return;
  const request = playId;
  audioEnd = current.end;
  btn.textContent = '停止';
  try {
    gate.seek(current.start);
    await reading.play();
  } catch {
    if (playId === request) audioError();
  }
}
window.addEventListener('pagehide', stopSound);

const count = () => Object.keys(progress.endings).length;
const friend = (text: string) => role === 'boy' ? text.replace(/小山(?!一样)/g, '小雪') : text;
const go = (route: string) => {
  if (location.hash === '#' + route) render();
  else location.hash = route;
};
const mapOf = (n: number) => 'map-' + Math.ceil(n / 9);
const pathName = (pair: string) => letters[+pair[0]] + ' · ' + letters[+pair[1]];
// Only static, build-validated copy is used in markup. User names go through textContent/value.
function ruby(text: string, sounds?: string[]) {
  const readings = sounds || exceptions[text]?.split(' ');
  return Array.from(friend(text)).map((ch, i) => {
    const py = ch !== text[i] ? 'xuě' : readings?.[i] || dictionary[ch];
    return /\p{Script=Han}/u.test(ch) && py ? `<ruby>${ch}<rt>${py}</rt></ruby>` : ch;
  }).join('');
}
function syncPinyin() {
  game.classList.toggle('with-pinyin', progress.pinyin);
  phonetic.setAttribute('aria-pressed', String(progress.pinyin));
  phonetic.setAttribute('aria-label', progress.pinyin ? '隐藏拼音' : '显示拼音');
}
phonetic.onclick = () => { progress.pinyin = !progress.pinyin; syncPinyin(); save(); };

function choose() {
  previous = returnTo || 'home';
  scene.innerHTML = `<form id="characters">
    <header><h2>选择角色</h2><p class="rule">你想扮演谁？</p></header>
    <div class="people">${(['boy','girl'] as const).map(value =>
      `<label><input type="radio" name="role" value="${value}" ${value === role ? 'checked' : ''}><span>${roleNames[value]}</span></label>`).join('')}
    </div>
    <input id="nickname" aria-label="昵称（选填）" maxlength="8" placeholder="取个昵称（选填）" autocomplete="off">
    <button type="submit" class="primary">开启旅程</button>
  </form>`;
  get<HTMLInputElement>('nickname').value = progress.name;
  get<HTMLFormElement>('characters').onsubmit = (e) => {
    e.preventDefault();
    role = new FormData(get<HTMLFormElement>('characters')).get('role') === 'boy' ? 'boy' : 'girl';
    progress.role = role;
    progress.name = get<HTMLInputElement>('nickname').value.trim();
    save();
    go(returnTo || mapOf(progress.last));
    returnTo = '';
  };
}
function map() {
  previous = 'home';
  const firstNumber = page * 9 + 1;
  scene.innerHTML = `<div id="valley">
    <header><h2>八十一境</h2><p class="rule">任选一关，听个故事</p></header>
    <div class="map-bar">
      <button data-action="role"><i class="avatar ${role}"></i><span id="player"></span> ⇄</button>
      <button data-action="seals">印章 ${count()} / 81</button>
    </div>
    <nav class="stones" aria-label="故事地图">${positions.map(offset => {
      const {n,title} = levels[firstNumber + offset - 1];
      const done = !!progress.endings[n];
      return `<button data-go="story-${n}" aria-label="第${n}关 ${title}${done ? ' 已收集' : ''}" class="${done ? 'done' : ''} ${n === progress.last ? 'here' : ''}">
        <b>${n}</b><span>${title}</span></button>`;
    }).join('')}</nav>
    <nav class="pager" aria-label="切换地图">
      <button class="circle" aria-label="上一页" data-go="map-${page}" ${page === 0 ? 'disabled' : ''}>‹</button>
      <button class="primary" data-action="all">全部 81 关</button>
      <button class="circle" aria-label="下一页" data-go="map-${page + 2}" ${page === 8 ? 'disabled' : ''}>›</button>
    </nav>
    <div class="pages">${page + 1} / 9</div></div>`;
  get('player').textContent = progress.name || roleNames[role];
}

function modal(title: string, body: string) {
  stopSound();
  drawer.innerHTML = `<div class="drawer-title"><h2 id="drawer-title">${title}</h2><button aria-label="关闭" class="circle" data-action="close">×</button></div>${body}`;
  if (!drawer.open) drawer.showModal();
  drawer.scrollTop = 0;
}
function landscape() {
  const total = count();
  const steps = [1, 9, 18, 27, 36, 45, 54, 63, 72, 81];
  const sights = ['竹林', '小屋', '溪水', '石桥', '桃林', '仙鹤', '飞瀑', '云海', '山寺', '完整画卷'];
  // Reveal the nine painted regions independently of the order the chapters were played.
  const regions = [63,72,45,36,54,27,1,9,18];
  const next = steps.findIndex(n => n > total);
  const caption = next < 0 ? '八十一境走完了，山水画卷已集齐。' :
    `再收集 ${steps[next]-total} 枚印章，点亮${sights[next]}。`;
  return `<details class="scroll" ${total <= 1 || total === 81 ? 'open' : ''}>
    <summary>我的山水画卷 · ${total} / 81</summary>
    <div class="panorama" role="img" aria-label="溪水、竹林和山寺组成的山水画卷">
      ${regions.map(n => `<div class="${total >= n ? 'lit' : ''}"></div>`).join('')}
      ${total === 81 ? '<b class="stamp">圆满</b>' : ''}
    </div><p>${caption}</p></details>`;
}
function directory(seals: boolean) {
  const found = levels.filter(l => progress.endings[l.n]);
  const buttons = (seals ? found : levels).map(l =>
    `<button data-${seals ? 'paths' : 'go'}="${seals ? l.n : 'story-' + l.n}" aria-label="第${l.n}关 ${l.title}" class="${progress.endings[l.n] ? 'found' : ''}">
      ${seals ? `<strong class="stamp">${l.stamp}</strong><small>${l.n} ${l.title}</small>` : l.n}</button>`).join('');
  modal(seals ? `我的印章 · ${count()}/81` : '全部 81 关',
    (seals ? landscape() : '') + `<div class="${seals ? 'seals' : 'numbers'}">${buttons}</div>` +
    (seals ? `<p>${count() === 81 ? '八十一境，全部走过了！' : count() ? '点印章，回看你走过的结局。' : '完成古今两个选择，就能得到一枚印章。'}</p>` :
      '<button class="minor" data-action="random">随机玩一关</button>'));
}
function paths(n: number) {
  const level = levels[n - 1];
  const seen = progress.endings[n] ?? [];
  modal(level.title + ' · ' + seen.length + '/9', `<div class="paths">${seen.map(pair =>
    `<button data-go="end-${n}-${pair}">${pathName(pair)}　${friend(level.acts[1].choices[+pair[1]].outcome)}</button>`).join('')}</div>
    <button class="minor" data-go="story-${n}">换个选择</button>`);
}
function painting(art: number, modern: boolean) {
  return `<div class="painting" aria-hidden="true"><div style="background-image:url(/yinian/sheet${Math.floor(art/4)}.webp);background-position:${modern ? 100 : 0}% ${art % 4 / 3 * 100}%"></div></div>`;
}
function story(modern: boolean) {
  const { n, label, title, acts, art } = current;
  const { question, choices } = acts[Number(modern)];
  const echo = modern ? acts[0].choices[first].outcome : '';
  previous = modern ? 'story-' + n : mapOf(n);
  const era = modern ? '两千年后' : '很久以前';
  scene.innerHTML = `<article class="episode">
    <header><p>第${label}境 · ${era}</p><h2>${title}</h2></header>
    ${painting(art,modern)}
    <section class="script">
      ${echo ? `<div class="echo">那时，${ruby(echo)}</div>` : ''}
      <p class="question">${ruby(question).replace(/。(?!$)/g, '。<br>')}</p>
      <h3 class="rule"><i class="avatar ${role}" aria-label="${roleNames[role]}"></i>你会怎么做？</h3>
      <div class="answers">${choices.map(({ answer },i) => `<button data-answer="${i}"><b>${letters[i]}</b><span>${ruby(answer)}</span></button>`).join('')}</div>
      <button class="text-link" data-go="${mapOf(n)}">返回地图</button>
    </section></article>`;
}

function ending(pair: string) {
  const { n, label, title, acts, art, lesson, quote, sounds, stamp } = current;
  const [past, now] = acts.map((act,i) => act.choices[+pair[i]].outcome);
  previous = mapOf(n);
  scene.innerHTML = `<article class="episode ending">
    <header><p>第${label}境 · ${title}</p><h2>${stamp}</h2></header>
    ${painting(art,true)}
    <section class="script">
      <div class="outcomes"><p><b>古</b><span>${ruby(past)}</span></p><p><b>今</b><span>${ruby(now)}</span></p></div>
      <p class="lesson">${ruby(lesson)}</p>
      <blockquote>${ruby(quote,sounds)}<small>《道德经》第${label}章</small></blockquote>
      <div class="actions"><button data-action="listen">听本章</button><a href="/#chapter-${n}">读原文</a><button data-action="share">保存卡片</button></div>
      <div class="album"><button class="seal-link" data-action="seals"><strong class="stamp">${stamp}</strong>印章册</button><button class="seal-link" data-paths="${n}">本关结局 ${progress.endings[n]?.length || 0}/9 ›</button></div>
      <div class="controls"><button class="minor" data-go="story-${n}">再玩一次</button><button class="primary" data-go="${n < 81 ? 'story-'+(n+1) : mapOf(n)}">${n < 81 ? '下一关' : '回到地图'}</button></div>
      <button class="text-link" data-go="${mapOf(n)}">返回地图</button>
    </section></article>`;
}

function render() {
  stopSound();
  drawer.close();
  const match = location.hash.match(/^#(story|now|end)-([1-9]\d?)(?:-([0-2]{1,2}))?$/);
  const area = location.hash.match(/^#map-([1-9])$/);
  let view = location.hash === '#choose' ? 'choose' : area ? 'map' : 'home';
  if (match && levels[+match[2] - 1]) {
    current = levels[+match[2] - 1];
    const code = match[3] || '';
    view = match[1] === 'end' && progress.endings[current.n]?.includes(code) ? 'end'
      : match[1] === 'now' && code.length === 1 ? 'now' : 'story';
    first = Number(code[0] || 0);
  }
  if (!progress.role && view !== 'home' && view !== 'choose') {
    returnTo = match && levels[+match[2]-1] ? 'story-' + current.n : area ? area[0].slice(1) : '';
    view = 'choose';
  }
  const playing = ['story', 'now', 'end'].includes(view);
  if (playing) {
    narrationView = `${view}-${current.n}-${role}`;
    if (view !== 'story') narrationView += '-' + match![3];
  } else {
    narrationView = view === 'map' ? 'map-' + area![1] : view;
  }
  const cover = view === 'home';
  get('cover').hidden = !cover;
  back.hidden = cover;
  phonetic.hidden = !playing;
  scene.hidden = cover;
  game.dataset.view = view;
  syncPinyin();
  if (cover) {
    returnTo = '';
    get('change').hidden = !progress.role;
    get('begin').textContent = progress.role ? '继续问道' : '开始问道';
    get('begin').dataset.go = progress.role ? mapOf(progress.last) : 'choose';
  } else if (view === 'choose') choose();
  else if (view === 'map') { page = Number(area![1]) - 1; map(); }
  else {
    if (progress.last !== current.n) { progress.last = current.n; save(); }
    if (view === 'end') ending(match![3]);
    else story(view === 'now');
  }
  document.title = cover ? '一念之间｜道德经亲子故事游戏 · 八十一境' :
    (playing ? current.title : view === 'map' ? '八十一境' : '选择角色') + ' · 一念之间';
  window.scrollTo(0, 0);
  game.focus({ preventScroll:true });
}

back.onclick = () => {
  if (game.dataset.view === 'choose' && !progress.role) go('home');
  else go(previous);
};
document.addEventListener('click', async e => {
  const btn = (e.target as Element).closest('button');
  if (!btn) return;
  const { action, go: target, answer, paths: id } = btn.dataset;
  if (target) { go(target); drawer.close(); }
  if (id) paths(+id);
  if (answer !== undefined) {
    const n = current.n;
    if (game.dataset.view === 'story') go(`now-${n}-${answer}`);
    else if (game.dataset.view === 'now') {
      const pair = String(first) + answer;
      const seen = progress.endings[n] ??= [];
      if (!seen.includes(pair)) { seen.push(pair); save(); }
      go(`end-${n}-${pair}`);
    }
  }
  switch (action) {
    case 'role': returnTo = 'map-' + (page+1); go('choose'); break;
    case 'random': go('story-' + (Math.floor(Math.random()*81)+1)); break;
    case 'seals': directory(true); break;
    case 'all': directory(false); break;
    case 'listen': void listen(btn); break;
    case 'close': drawer.close(); break;
    case 'share': {
      const chapter = current;
      const before = location.hash;
      btn.disabled = true;
      try {
        const code = before.split('-').at(-1)!;
        const url = await drawCard(chapter, chapter.acts.map((a,i) => friend(a.choices[+code[i]].outcome)));
        if (before !== location.hash) return;
        modal('我的悟道卡', `<img class="card" alt="第${chapter.n}关悟道卡" src="${url}"><a class="minor" href="${url}" download="一念之间-${chapter.title}.png">保存图片</a><p>也可以长按图片保存</p>`);
      } catch { message('图片暂时没有生成，请稍后再试。'); }
      finally { btn.disabled = false; }
    }
  }
});
window.addEventListener('hashchange', render);
render();
