// Six arenas: same grid rules, own look and own mechanic.
// Special tiles are fixed per arena so players can learn them.

const cells = (list, kind, extra = {}) => list.map(([x, y]) => ({ x, y, kind, ...extra }));
const row = (y, x0, x1, kind, extra) => {
  const out = [];
  const step = x1 >= x0 ? 1 : -1;
  for (let x = x0; x !== x1 + step; x += step) out.push({ x, y, kind, ...extra });
  return out;
};

export const ARENAS = [
  {
    id: 'park', name: 'Sunny Park', mechanic: 'Tall bushes hide you', density: 0.72,
    palette: { floorA: '#7cc95a', floorB: '#6dbb4c', wall: '#8a6a4a', wallTop: '#a5835f', brick: '#c98a4b', brickLine: '#8f5a2b', border: '#5d4630', bg: '#bfe7ff' },
    special: () => cells([[3, 5], [3, 6], [3, 7], [11, 5], [11, 6], [11, 7], [6, 3], [7, 3], [8, 3], [6, 9], [7, 9], [8, 9]], 'bush'),
  },
  {
    id: 'beach', name: 'Beach', mechanic: 'Waves flood 2 whole lines: get out!', density: 0.68,
    palette: { floorA: '#f4dea0', floorB: '#ead28d', wall: '#9b9b9b', wallTop: '#bdbdbd', brick: '#e8b85c', brickLine: '#b5853a', border: '#3fa7d6', bg: '#7fd3f5' },
    special: () => [],
  },
  {
    id: 'candy', name: 'Candy Land', mechanic: 'Jelly pads bounce you 2 squares', density: 0.7,
    palette: { floorA: '#ffd1e8', floorB: '#ffc0df', wall: '#ff7fb6', wallTop: '#ffa6cc', brick: '#7a4a2a', brickLine: '#4e2c16', border: '#c94f8a', bg: '#fff0f8' },
    special: () => cells([[5, 5], [9, 5], [5, 7], [9, 7], [7, 1], [7, 11], [1, 6], [13, 6]], 'jelly'),
  },
  {
    id: 'snow', name: 'Snow Village', mechanic: 'Ice makes you slide', density: 0.68,
    palette: { floorA: '#f4f9ff', floorB: '#e6f0fb', wall: '#7fa7c9', wallTop: '#a9c9e4', brick: '#d64545', brickLine: '#f2d14b', border: '#3d5f80', bg: '#cfe6ff' },
    special: () => cells([
      [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [5, 6], [7, 6], [9, 6], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7],
      [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [13, 4], [13, 5], [13, 6], [13, 7], [13, 8],
    ], 'ice'),
  },
  {
    id: 'toy', name: 'Toy Room', mechanic: 'Train tracks carry you along', density: 0.7,
    palette: { floorA: '#8ec5e8', floorB: '#7db8de', wall: '#f2c14e', wallTop: '#f7d77f', brick: '#e45b5b', brickLine: '#a83232', border: '#6c4ab6', bg: '#e8dcff' },
    special: () => [...row(3, 3, 11, 'conveyor', { dir: 'right' }), ...row(9, 11, 3, 'conveyor', { dir: 'left' })],
  },
  {
    id: 'lava', name: 'Lava Factory', mechanic: 'Vents erupt: watch for the !', density: 0.66,
    palette: { floorA: '#5b5f66', floorB: '#51555b', wall: '#2f3237', wallTop: '#45494f', brick: '#a0703c', brickLine: '#6b4520', border: '#e2561f', bg: '#2a1712' },
    special: () => [[3, 3], [11, 3], [7, 6], [3, 9], [11, 9]].map(([x, y], i) => ({ x, y, kind: 'vent', offset: i * 72 })),
  },
];

export function getArena(id) {
  return ARENAS.find(a => a.id === id) || ARENAS[0];
}
