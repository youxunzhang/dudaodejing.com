export const seals = [
  { key: '1', mark: '水', name: '水印', color: 'blue' },
  { key: '2', mark: '木', name: '木印', color: 'green' },
  { key: '3', mark: '月', name: '月印', color: 'red' },
] as const;

export const characters = [
  { id: 'girl', name: '冰雪公主' },
  { id: 'boy', name: '青衣道童' },
] as const;

export const levels = [
  {
    name: '竹溪小径',
    rows: [
      '3......#G',
      '####.#2#.',
      '1....#...',
      '.#######.',
      '.#...#...',
      '.#.#.#.##',
      'S#.#.....',
    ],
  },
  {
    name: '松风山道',
    rows: [
      '.....2....G',
      '####.#####.',
      '.....#3#...',
      '.#####.#.##',
      '1#.......#.',
      '.#.#######.',
      '.#.#.......',
      '.#.#####.#.',
      'S#.......#.',
    ],
  },
  {
    name: '云顶城堡',
    rows: [
      '..3#........G',
      '.###.#.#####.',
      '.....#..2..#.',
      '.#########.#.',
      '.......#...#.',
      '##.#####.###.',
      '...#.....#...',
      '####.#####.##',
      '...#.#.....#.',
      '.#.#.#.#####.',
      'S#..1#.......',
    ],
  },
];

export const directions = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const;

export type Direction = keyof typeof directions;
export type Point = { x: number; y: number };

export function makeMaze(rows: string[]) {
  const tiles = rows.join('');
  const width = rows[0].length;
  const height = rows.length;
  const at = (index: number): Point => ({ x: index % width, y: Math.floor(index / width) });
  const canWalk = (index: number) => index >= 0 && index < tiles.length && tiles[index] !== '#';

  function move(index: number, direction: Direction) {
    const point = at(index);
    const offset = directions[direction];
    const x = point.x + offset.x;
    const y = point.y + offset.y;
    if (x < 0 || x >= width || y < 0 || y >= height) return index;
    const next = y * width + x;
    return canWalk(next) ? next : index;
  }

  function pathToNearest(from: number, targets: ReadonlySet<number>) {
    const queue = [from];
    const previous = new Map([[from, -1]]);
    for (const point of queue) {
      if (targets.has(point)) {
        const path: number[] = [];
        for (let current = point; current !== -1; current = previous.get(current)!) path.push(current);
        return path.reverse();
      }
      for (const direction of Object.keys(directions) as Direction[]) {
        const next = move(point, direction);
        if (previous.has(next)) continue;
        previous.set(next, point);
        queue.push(next);
      }
    }
    return [];
  }

  return {
    tiles, width, height, at, canWalk, move, pathToNearest,
    start: tiles.indexOf('S'),
    goal: tiles.indexOf('G'),
    prizes: seals.map(seal => tiles.indexOf(seal.key)),
  };
}
