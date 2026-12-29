import { characters, directions, levels, makeMaze, seals, type Direction } from '../data/yinian-maze';

type Character = (typeof characters)[number]['id'];
const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const board = find('board');
const plot = find('plot');
const canvas = find<HTMLCanvasElement>('routes');
const context = canvas.getContext('2d')!;
const markers = find('markers');
const player = find<HTMLImageElement>('player');
const dialog = find<HTMLDialogElement>('finished');
const levelButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-level]'));
const roleButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-role]'));
const arrows = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-move]'));
const storageKey = 'yinian-maze-v1';

function restore() {
  const result: { role: Character; completed: number[] } = { role: 'girl', completed: [] };
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
    const storyRole = JSON.parse(localStorage.getItem('yinian-v1') || '{}')?.role;
    if (stored?.role === 'girl' || stored?.role === 'boy') result.role = stored.role;
    else if (storyRole === 'boy') result.role = storyRole;
    if (Array.isArray(stored?.completed)) result.completed = stored.completed.filter((index: number) =>
      Number.isInteger(index) && index >= 0 && index < levels.length);
  } catch { /* The game also works when local storage is blocked. */ }
  return result;
}

const preferences = restore();
let level = 0;
let maze = makeMaze(levels[level].rows);
let position = maze.start;
let path = [position];
let hint: number[] = [];
let won = false;
const collected = new Set<number>();

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* Optional progress. */ }
}

function say(text: string) {
  find('trail-message').textContent = text;
}

function locate(element: HTMLElement, cell: number) {
  const { x, y } = maze.at(cell);
  element.style.left = ((x + 0.5) / maze.width * 100) + '%';
  element.style.top = ((y + 0.5) / maze.height * 100) + '%';
}

function place(markerClass: string, text: string, cell: number) {
  const marker = document.createElement('span');
  marker.className = markerClass;
  marker.textContent = text;
  locate(marker, cell);
  markers.append(marker);
  return marker;
}

function paint() {
  const { width, height } = plot.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  const pixelsWide = Math.round(width * scale), pixelsHigh = Math.round(height * scale);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  context.lineCap = context.lineJoin = 'round';
  const dx = width / maze.width, dy = height / maze.height;
  const unit = Math.min(dx, dy);

  function trace(cell: number, start: boolean) {
    const { x, y } = maze.at(cell);
    if (start) context.moveTo((x + 0.5) * dx, (y + 0.5) * dy);
    else context.lineTo((x + 0.5) * dx, (y + 0.5) * dy);
  }

  function stroke(color: string, weight: number) {
    context.strokeStyle = color;
    context.lineWidth = weight * unit;
    context.stroke();
  }

  context.beginPath();
  for (let cell = 0; cell < maze.tiles.length; cell++) {
    if (!maze.canWalk(cell)) continue;
    for (const direction of ['right', 'down'] as const) {
      const next = maze.move(cell, direction);
      if (next !== cell) {
        trace(cell, true);
        trace(next, false);
      }
    }
  }
  stroke('#3c533d6d', .79);
  stroke('#887146', .68);
  stroke('#e5c581', .58);
  stroke('#fae8b9', .42);

  if (path.length > 1) {
    context.beginPath();
    path.forEach((cell, index) => trace(cell, index === 0));
    stroke('#b58a556d', .24);
  }

  if (hint.length > 1) {
    context.beginPath();
    hint.forEach((cell, index) => trace(cell, index === 0));
    context.setLineDash([unit * .20, unit * .17]);
    stroke('#fff8d8', .32);
    stroke('#b25129', .17);
    context.setLineDash([]);
  }
}

function update() {
  locate(player, position);
  find('treasure-count').textContent = collected.size + ' / ' + seals.length;
  board.dataset.unlocked = String(collected.size === seals.length);
  seals.forEach((seal, index) => {
    const cell = maze.prizes[index];
    const found = collected.has(cell);
    document.querySelector<HTMLElement>('[data-prize="' + cell + '"]')!.hidden = found;
    const slot = document.querySelector<HTMLElement>('[data-slot="' + seal.key + '"]')!;
    slot.dataset.found = String(found);
    slot.querySelector('[data-seal-state]')!.textContent = found ? '已收集' : '未收集';
  });
  for (const arrow of arrows) {
    arrow.dataset.blocked = String(maze.move(position, arrow.dataset.move as Direction) === position);
  }
  paint();
}

function selectRole(role: Character) {
  preferences.role = role;
  player.src = '/yinian/maze/' + role + '.webp';
  for (const button of roleButtons) button.setAttribute('aria-pressed', String(button.dataset.role === role));
}

function startLevel(index: number) {
  level = index;
  maze = makeMaze(levels[index].rows);
  position = maze.start;
  path = [position];
  hint = [];
  won = false;
  collected.clear();
  dialog.close();
  find('map-title').textContent = levels[index].name;
  player.style.setProperty('--token', (72 / maze.width) + '%');
  markers.replaceChildren();
  place('landmark start', '石桥', maze.start);
  place('landmark gate', '城门', maze.goal);
  seals.forEach((seal, i) => {
    const marker = place('seal-mark map-seal ' + seal.color, seal.mark, maze.prizes[i]);
    marker.dataset.prize = String(maze.prizes[i]);
  });
  for (const button of levelButtons) {
    const active = Number(button.dataset.level) === index;
    button.setAttribute('aria-pressed', String(active));
    if (preferences.completed.includes(Number(button.dataset.level))) button.dataset.done = 'true';
  }
  selectRole(preferences.role);
  say('从石桥出发，先找一枚宝印吧！');
  update();
}

function step(direction: Direction) {
  if (won || dialog.open) return;
  const next = maze.move(position, direction);
  if (next === position) {
    say('这边没有路，换个方向试试。');
    return;
  }

  position = next;
  if (path.at(-2) === next) path.pop();
  else path.push(next);
  hint = hint[1] === next ? hint.slice(1) : [];

  const prize = maze.prizes.indexOf(next);
  if (prize >= 0 && !collected.has(next)) {
    collected.add(next);
    say(collected.size === seals.length
      ? '宝印集齐啦！去右上角的城门吧。'
      : '找到' + seals[prize].name + '了！还差 ' + (seals.length - collected.size) + ' 枚。');
  }

  if (next === maze.goal) {
    if (collected.size === seals.length) {
      won = true;
      if (!preferences.completed.includes(level)) preferences.completed.push(level);
      levelButtons[level].dataset.done = 'true';
      save();
      say('找到城堡啦！');
      find('next-level').textContent = level < levels.length - 1 ? '下一张地图' : '回到第一张地图';
      dialog.showModal();
    } else {
      say('再找 ' + (seals.length - collected.size) + ' 枚宝印，就能打开城门。');
    }
  }
  update();
}

find('hint').addEventListener('click', () => {
  if (won) return;
  const missing = maze.prizes.filter(cell => !collected.has(cell));
  hint = maze.pathToNearest(position, new Set(missing.length ? missing : [maze.goal])).slice(0, 5);
  say(missing.length ? '跟着小鹿留下的橙色虚线走。' : '橙色虚线指向城门。');
  paint();
});
find('reset').addEventListener('click', () => startLevel(level));
find('play-again').addEventListener('click', () => { startLevel(level); board.focus(); });
find('next-level').addEventListener('click', () => { startLevel((level + 1) % levels.length); board.focus(); });
for (const button of levelButtons) button.addEventListener('click', () => {
  const index = Number(button.dataset.level);
  if (index !== level) startLevel(index);
});
for (const button of roleButtons) button.addEventListener('click', () => {
  const role = button.dataset.role as Character;
  selectRole(role);
  save();
  say(characters.find(character => character.id === role)!.name + '准备好了！');
});
for (const arrow of arrows) arrow.addEventListener('click', () => step(arrow.dataset.move as Direction));

const keyMap = new Map<string, Direction>([
  ['ArrowUp', 'up'], ['ArrowLeft', 'left'], ['ArrowDown', 'down'], ['ArrowRight', 'right'],
]);
window.addEventListener('keydown', event => {
  const direction = keyMap.get(event.key);
  if (!direction || dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  step(direction);
});

let gesture: { x: number; y: number; id: number } | undefined;
board.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  gesture = { x: event.clientX, y: event.clientY, id: event.pointerId };
  board.setPointerCapture(event.pointerId);
});
board.addEventListener('pointercancel', () => { gesture = undefined; });
board.addEventListener('pointerup', event => {
  if (!gesture || gesture.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
  gesture = undefined;
  if (event.pointerType !== 'mouse' && Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
    step(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
    return;
  }

  const rect = plot.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * maze.width);
  const y = Math.floor((event.clientY - rect.top) / rect.height * maze.height);
  if (x < 0 || x >= maze.width || y < 0 || y >= maze.height) return;
  const current = maze.at(position);
  for (const [direction, delta] of Object.entries(directions)) {
    if (x - current.x === delta.x && y - current.y === delta.y) {
      step(direction as Direction);
      return;
    }
  }
});

new ResizeObserver(paint).observe(plot);
startLevel(0);
