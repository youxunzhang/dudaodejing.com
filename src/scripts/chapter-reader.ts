import { AudioSeekGate } from './audio-seek-gate';

interface ReaderTimeline {
  chapters: { number: number; start: number; end: number }[];
  segments: { chapter: number; start: number }[];
  duration: number;
}
interface SavedReading {
  chapter: number; offset: number; pinyin: boolean; translation: boolean;
  script: string; fontSize: number; speed: string; mode: string; follow: boolean;
}

const root = document.querySelector<HTMLElement>('#chapter-reader');
if (root) {
  const timeline: ReaderTimeline = JSON.parse(document.querySelector('#chapter-reader-timeline')!.textContent!);
  const audio = root.querySelector<HTMLAudioElement>('[data-reader-audio]')!;
  const chapterElements = [...root.querySelectorAll<HTMLElement>('[data-reader-chapter]')];
  const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-chapter-link]')];
  const lines = [...root.querySelectorAll<HTMLButtonElement>('[data-first-segment]')];
  const scroll = root.querySelector<HTMLElement>('[data-reader-scroll]')!;
  const play = root.querySelector<HTMLButtonElement>('[data-play]')!;
  const previous = root.querySelector<HTMLButtonElement>('[data-previous]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-next]')!;
  const progress = root.querySelector<HTMLInputElement>('[data-progress]')!;
  const speed = root.querySelector<HTMLSelectElement>('[data-speed]')!;
  const mode = root.querySelector<HTMLSelectElement>('[data-mode]')!;
  const script = root.querySelector<HTMLSelectElement>('[data-script]')!;
  const size = root.querySelector<HTMLInputElement>('[data-font-size]')!;
  const follow = root.querySelector<HTMLInputElement>('[data-follow]')!;
  const pinyin = root.querySelector<HTMLButtonElement>('[data-toggle-pinyin]')!;
  const translation = root.querySelector<HTMLButtonElement>('[data-toggle-translation]')!;
  const status = root.querySelector<HTMLElement>('[data-player-status]')!;
  const sidebar = root.querySelector<HTMLElement>('.reader-sidebar')!;
  const openDirectory = root.querySelector<HTMLButtonElement>('[data-open-directory]')!;
  const search = root.querySelector<HTMLInputElement>('[data-search]')!;
  const chapterPicker = root.querySelector<HTMLDialogElement>('#quick-chapter-picker')!;
  const openChapterPicker = root.querySelector<HTMLButtonElement>('[data-open-chapter-picker]')!;
  const chapterNumberInput = root.querySelector<HTMLInputElement>('[data-chapter-number]')!;
  const quickChapterButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-quick-chapter]')];
  const mobile = matchMedia('(max-width: 700px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = 'dudaodejing-chapter-reader-v1';
  let chapterNumber = 1;
  let activeLine: HTMLButtonElement | undefined;
  let desiredTime = 0;
  let generation = 0;
  let boundaryTimer: ReturnType<typeof setTimeout> | undefined;
  let lastSaved = 0;
  const seekGate = new AudioSeekGate(audio, () => {
    if (!audio.paused) {
      status.textContent = `正在朗读${chapterElements[chapterNumber - 1].querySelector('h2')!.textContent} · ${speed.value}×`;
      updatePlayState(); scheduleBoundary();
    }
  }, () => {
    stop();
    status.textContent = '所选章节暂时无法定位，请检查网络后再次点击播放。';
  });
  let saved: Partial<SavedReading> = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { /* Reading also works without storage. */ }
  const validChapter = (number: number) => Number.isInteger(number) && number >= 1 && number <= 81;
  const chapter = () => timeline.chapters[chapterNumber - 1];
  const clamp = (number: number, min: number, max: number) => Math.min(max, Math.max(min, number));
  const formatTime = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds) % 60)).padStart(2, '0')}`;
  const parseHash = () => { const value = Number(location.hash.match(/^#chapter-(\d+)$/)?.[1]); return validChapter(value) ? value : undefined; };

  function save() {
    try {
      const value: SavedReading = {
        chapter: chapterNumber, offset: clamp(desiredTime - chapter().start, 0, chapter().end - chapter().start),
        pinyin: pinyin.getAttribute('aria-pressed') === 'true', translation: translation.getAttribute('aria-pressed') === 'true',
        script: script.value, fontSize: Number(size.value), speed: speed.value, mode: mode.value, follow: follow.checked,
      };
      localStorage.setItem(storageKey, JSON.stringify(value));
    } catch { /* A disabled or full storage must not interrupt playback. */ }
  }
  function updateProgress(time = desiredTime) {
    const duration = chapter().end - chapter().start;
    const elapsed = clamp(time - chapter().start, 0, duration);
    progress.max = String(duration); progress.value = String(elapsed);
    progress.setAttribute('aria-valuetext', `${formatTime(elapsed)}，本章共 ${formatTime(duration)}`);
    root!.querySelector('[data-elapsed]')!.textContent = formatTime(elapsed);
    root!.querySelector('[data-duration]')!.textContent = formatTime(duration);
  }
  function highlight(time: number, autoScroll = false) {
    let low = 0, high = timeline.segments.length - 1;
    while (low < high) { const middle = Math.ceil((low + high) / 2); if (timeline.segments[middle].start <= time) low = middle; else high = middle - 1; }
    const line = lines.find(item => Number(item.dataset.firstSegment) <= low && Number(item.dataset.lastSegment) >= low);
    if (!line || line === activeLine || timeline.segments[low].chapter !== chapterNumber) return;
    activeLine?.classList.remove('is-current'); activeLine?.removeAttribute('aria-current');
    activeLine = line; line.classList.add('is-current'); line.setAttribute('aria-current', 'true');
    if (autoScroll && follow.checked) {
      const rect = line.getBoundingClientRect(), pane = scroll.getBoundingClientRect();
      if (rect.top < pane.top + 12 || rect.bottom > pane.bottom - 12) line.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }
  }
  function updatePlayState() {
    root!.querySelector<HTMLElement>('[data-play-icon]')!.hidden = !audio.paused;
    root!.querySelector<HTMLElement>('[data-pause-icon]')!.hidden = audio.paused;
    play.setAttribute('aria-label', audio.paused ? '播放本章' : '暂停朗读');
  }
  function stop() { generation++; clearTimeout(boundaryTimer); audio.pause(); seekGate.cancel(); updatePlayState(); }
  function seek(time: number) {
    desiredTime = time;
    seekGate.seek(time);
    updateProgress(time); highlight(time);
  }
  function updateView(number: number, writeHistory = false) {
    chapterNumber = number;
    chapterElements.forEach((element, index) => { element.hidden = index !== number - 1; });
    links.forEach((link, index) => { if (index === number - 1) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
    quickChapterButtons.forEach((button, index) => { if (index === number - 1) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
    root!.querySelector('[data-current-chapter-number]')!.textContent = String(number);
    previous.disabled = number === 1; next.disabled = number === 81;
    const current = chapterElements[number - 1];
    const label = current.querySelector('h2')!.textContent!;
    const title = links[number - 1].querySelector('strong')!.textContent!;
    root!.querySelector('[data-player-chapter]')!.textContent = `${label} · ${title}`;
    root!.querySelector<HTMLAnchorElement>('[data-notes-link]')!.href = `/zh/daodejing/${number}/`;
    activeLine?.classList.remove('is-current'); activeLine?.removeAttribute('aria-current'); activeLine = undefined;
    scroll.scrollTop = 0;
    if (writeHistory && parseHash() !== number) history.pushState(null, '', `${location.pathname}${location.search}#chapter-${number}`);
    const selected = links[number - 1], list = selected.parentElement!;
    list.scrollTop = Math.max(0, selected.offsetTop - list.offsetTop - list.clientHeight / 2 + selected.clientHeight / 2);
  }
  function closeMenu() {
    document.documentElement.classList.remove('directory-open');
    openDirectory.setAttribute('aria-expanded', 'false');
    sidebar.removeAttribute('role'); sidebar.removeAttribute('aria-modal');
    if (mobile.matches && sidebar.contains(document.activeElement)) openDirectory.focus();
    sidebar.inert = mobile.matches;
  }
  function selectChapter(number: number, offset = 0, writeHistory = true) {
    if (!validChapter(number)) return;
    stop(); updateView(number, writeHistory);
    const safeOffset = Number.isFinite(offset) ? clamp(offset, 0, chapter().end - chapter().start) : 0;
    seek(chapter().start + safeOffset);
    status.textContent = `已选${chapterElements[number - 1].querySelector('h2')!.textContent}，点击播放开始听读。`;
    closeMenu(); save();
  }
  async function playAt(time: number) {
    seek(time);
    const ticket = ++generation;
    status.textContent = '正在加载朗读…';
    try {
      await audio.play();
      if (ticket !== generation) return;
      status.textContent = seekGate.pending ? '正在定位所选章节…' : `正在朗读${chapterElements[chapterNumber - 1].querySelector('h2')!.textContent} · ${speed.value}×`;
      updatePlayState(); scheduleBoundary();
    } catch {
      if (ticket === generation) { stop(); status.textContent = '暂时无法播放，请检查网络后再次点击。经文仍可阅读。'; }
    }
  }
  function handleBoundary() {
    if (audio.paused || seekGate.pending) return;
    if (audio.currentTime < chapter().end - .015) { scheduleBoundary(); return; }
    if (mode.value === 'loop') { void playAt(chapter().start); return; }
    if (mode.value === 'continuous' && chapterNumber < 81) {
      updateView(chapterNumber + 1, true); desiredTime = audio.currentTime; updateProgress(); highlight(desiredTime, true);
      status.textContent = `正在连续朗读${chapterElements[chapterNumber - 1].querySelector('h2')!.textContent}。`;
      scheduleBoundary(); save(); return;
    }
    desiredTime = chapter().end; stop(); updateProgress(); save();
    status.textContent = chapterNumber === 81 && mode.value === 'continuous' ? '八十一章已读完。慢慢读，常常读。' : '本章朗读完成。可以再听一遍，或自己选择下一章。';
  }
  function scheduleBoundary() {
    clearTimeout(boundaryTimer);
    if (!audio.paused && !seekGate.pending) boundaryTimer = setTimeout(handleBoundary, Math.max(15, (chapter().end - audio.currentTime) * 1000 / audio.playbackRate));
  }
  play.addEventListener('click', () => {
    if (!audio.paused) { if (!seekGate.pending) desiredTime = audio.currentTime; stop(); save(); status.textContent = '已暂停，再次点击播放可继续。'; return; }
    const time = desiredTime < chapter().start || desiredTime >= chapter().end - .1 ? chapter().start : desiredTime;
    void playAt(time);
  });
  previous.addEventListener('click', () => selectChapter(chapterNumber - 1));
  next.addEventListener('click', () => selectChapter(chapterNumber + 1));
  links.forEach(link => link.addEventListener('click', event => { event.preventDefault(); selectChapter(Number(link.dataset.chapterLink)); }));
  function chooseFromPicker(number: number) {
    if (!validChapter(number)) return;
    // A previous sidebar search must not hide the newly selected chapter.
    search.value = '';
    links.forEach(link => { link.hidden = false; });
    root!.querySelector<HTMLElement>('[data-no-results]')!.hidden = true;
    chapterPicker.close();
    selectChapter(number);
  }
  openChapterPicker.addEventListener('click', () => {
    closeMenu();
    root!.querySelector<HTMLDetailsElement>('.reader-settings')!.open = false;
    chapterNumberInput.value = String(chapterNumber);
    chapterPicker.showModal();
    if (!mobile.matches) { chapterNumberInput.focus(); chapterNumberInput.select(); }
  });
  root.querySelector('[data-close-chapter-picker]')!.addEventListener('click', () => chapterPicker.close());
  chapterPicker.addEventListener('click', event => { if (event.target === chapterPicker) chapterPicker.close(); });
  root.querySelector<HTMLFormElement>('[data-chapter-jump]')!.addEventListener('submit', event => {
    event.preventDefault();
    chooseFromPicker(chapterNumberInput.valueAsNumber);
  });
  quickChapterButtons.forEach(button => button.addEventListener('click', () => chooseFromPicker(Number(button.dataset.quickChapter))));
  lines.forEach(line => line.addEventListener('click', () => void playAt(timeline.segments[Number(line.dataset.firstSegment)].start)));
  progress.addEventListener('input', () => { seek(chapter().start + Number(progress.value)); scheduleBoundary(); save(); });
  speed.addEventListener('change', () => { audio.playbackRate = Number(speed.value); scheduleBoundary(); save(); });
  mode.addEventListener('change', () => { scheduleBoundary(); save(); });
  function toggle(button: HTMLButtonElement, className: string) {
    const enabled = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(enabled)); document.documentElement.classList.toggle(className, !enabled); save();
  }
  pinyin.addEventListener('click', () => toggle(pinyin, 'hide-pinyin'));
  translation.addEventListener('click', () => toggle(translation, 'hide-translation'));
  const scriptGlyphs = [...root.querySelectorAll<HTMLElement>('[data-traditional]')].flatMap(glyph => {
    const text = glyph.firstChild;
    return text instanceof Text ? [{ text, simplified: text.data, traditional: glyph.dataset.traditional! }] : [];
  });
  function applyScript() {
    const useTraditional = script.value === 'traditional';
    for (const glyph of scriptGlyphs) {
      glyph.text.data = useTraditional ? glyph.traditional : glyph.simplified;
    }
  }
  script.addEventListener('change', () => { applyScript(); save(); });
  size.addEventListener('input', () => { document.documentElement.style.setProperty('--reader-font-size', `${size.value}px`); save(); });
  follow.addEventListener('change', save);
  search.addEventListener('input', () => {
    const query = search.value.trim().replace(/\s/g, '');
    links.forEach(link => { link.hidden = !link.dataset.searchText!.replace(/\s/g, '').includes(query); });
    root!.querySelector<HTMLElement>('[data-no-results]')!.hidden = links.some(link => !link.hidden);
  });
  openDirectory.addEventListener('click', () => {
    sidebar.inert = false; document.documentElement.classList.add('directory-open');
    sidebar.setAttribute('role', 'dialog'); sidebar.setAttribute('aria-modal', 'true');
    openDirectory.setAttribute('aria-expanded', 'true'); search.focus();
  });
  root.querySelectorAll('[data-close-directory]').forEach(button => button.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeMenu(); root!.querySelector<HTMLDetailsElement>('.reader-settings')!.open = false; }
    if (event.key === 'Tab' && mobile.matches && document.documentElement.classList.contains('directory-open')) {
      const focusable = [...sidebar.querySelectorAll<HTMLElement>('a,button,input')].filter(element => !element.hidden && !element.closest('[hidden]'));
      const first = focusable[0], last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  mobile.addEventListener('change', closeMenu);
  audio.addEventListener('play', updatePlayState);
  audio.addEventListener('pause', () => { clearTimeout(boundaryTimer); updatePlayState(); });
  audio.addEventListener('seeked', scheduleBoundary);
  audio.addEventListener('ratechange', scheduleBoundary);
  audio.addEventListener('waiting', () => { if (!audio.paused) status.textContent = '正在缓冲朗读…'; });
  audio.addEventListener('playing', () => { status.textContent = seekGate.pending ? '正在定位所选章节…' : `正在朗读${chapterElements[chapterNumber - 1].querySelector('h2')!.textContent} · ${speed.value}×`; scheduleBoundary(); });
  audio.addEventListener('timeupdate', () => {
    if (audio.paused || seekGate.pending || audio.seeking) return;
    if (audio.currentTime < chapter().start - .15) { seek(desiredTime); status.textContent = '正在重新定位所选章节…'; return; }
    if (audio.currentTime >= chapter().end - .015) { handleBoundary(); return; }
    desiredTime = audio.currentTime; updateProgress(); highlight(desiredTime, true);
    if (Date.now() - lastSaved > 1000) { save(); lastSaved = Date.now(); }
  });
  audio.addEventListener('ended', () => {
    if (seekGate.pending) return;
    if (mode.value === 'loop') void playAt(chapter().start);
    else { desiredTime = chapter().end; stop(); updateProgress(); save(); status.textContent = '朗读完成，可以再次播放或选择章节。'; }
  });
  audio.addEventListener('error', () => { stop(); status.textContent = '音频加载失败，请检查网络后重试。经文和译文仍可阅读。'; });
  window.addEventListener('popstate', () => selectChapter(parseHash() ?? 1, 0, false));
  window.addEventListener('hashchange', () => { const number = parseHash(); if (number && number !== chapterNumber) selectChapter(number, 0, false); });
  window.addEventListener('pagehide', () => { if (!audio.paused && !seekGate.pending) desiredTime = audio.currentTime; stop(); save(); });

  // Apply preferences without starting audio. An explicit chapter link takes
  // priority over a different saved chapter. Reloading the same chapter keeps
  // its saved position instead of starting it over.
  if (saved.pinyin === false) { pinyin.setAttribute('aria-pressed', 'false'); document.documentElement.classList.add('hide-pinyin'); }
  if (saved.translation === false) { translation.setAttribute('aria-pressed', 'false'); document.documentElement.classList.add('hide-translation'); }
  if (saved.script === 'traditional') { script.value = 'traditional'; applyScript(); }
  if (typeof saved.fontSize === 'number' && saved.fontSize >= 24 && saved.fontSize <= 56) { size.value = String(saved.fontSize); document.documentElement.style.setProperty('--reader-font-size', `${size.value}px`); }
  if ([...speed.options].some(option => option.value === saved.speed)) speed.value = saved.speed!;
  if ([...mode.options].some(option => option.value === saved.mode)) mode.value = saved.mode!;
  if (typeof saved.follow === 'boolean') follow.checked = saved.follow;
  audio.playbackRate = Number(speed.value);
  document.documentElement.classList.add('reader-ready');
  openChapterPicker.disabled = false;
  const explicitChapter = parseHash();
  const initial = explicitChapter ?? (validChapter(Number(saved.chapter)) ? Number(saved.chapter) : 1);
  const restoreOffset = (!explicitChapter || explicitChapter === saved.chapter) && Number.isFinite(saved.offset);
  selectChapter(initial, restoreOffset ? saved.offset! : 0, false);
}
