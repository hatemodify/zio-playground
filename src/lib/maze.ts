export const WALL = { N: 1, E: 2, S: 4, W: 8 } as const;
export const DIRS = [
  { bit: WALL.N, opposite: WALL.S, dr: -1, dc: 0 },
  { bit: WALL.E, opposite: WALL.W, dr: 0, dc: 1 },
  { bit: WALL.S, opposite: WALL.N, dr: 1, dc: 0 },
  { bit: WALL.W, opposite: WALL.E, dr: 0, dc: -1 },
];

export interface Maze {
  theme?: Theme;
  size: number;
  walls: number[];
  solution: number[];
}

export function neighbourOf(size: number, cell: number, dir: (typeof DIRS)[number]): number | null {
  const r = Math.floor(cell / size) + dir.dr;
  const c = (cell % size) + dir.dc;
  return r < 0 || c < 0 || r >= size || c >= size ? null : r * size + c;
}
const THEMES = ['meadow', 'snow', 'peach', 'lilac'] as const;
type Theme = (typeof THEMES)[number];

function pick<T>(items: T[], random: () => number) {
  return items[Math.floor(random() * items.length)];
}

/** Choose opposite edges and keep each rabbit, carrot and scene distinct within a run. */
export function generateMaze(size: number, previous: Maze[] = [], random = Math.random): Maze {
  const last = size - 1;
  const edge = Array.from({ length: size }, (_, i) => i);
  const pairs: [number, number][] = [];
  for (const i of edge) {
    for (const j of edge) {
      if (Math.abs(i - j) < Math.floor(size / 3)) continue;
      pairs.push(
        [i, last * size + j],
        [last * size + i, j],
        [i * size, j * size + last],
        [i * size + last, j * size],
      );
    }
  }
  const choices = pairs.filter(([start, goal]) =>
    previous.every(({ solution }) => start !== solution[0] && goal !== solution[solution.length - 1]),
  );
  const [start, goal] = pick(choices, random);
  const theme = pick(
    THEMES.filter((t) => previous.every((maze) => maze.theme !== t)),
    random,
  );

  // Adding only unvisited neighbours builds a spanning tree. Mix long winding paths
  // with shorter branches and reconstruct the route through the parent links.
  const walls = new Array<number>(size * size).fill(WALL.N | WALL.E | WALL.S | WALL.W);
  const parent = new Array<number>(size * size).fill(-1);
  const frontier = [start];
  parent[start] = start;
  const branchChance = size === 5 ? 0.55 : 0.25;
  while (frontier.length) {
    const index = random() < branchChance ? Math.floor(random() * frontier.length) : frontier.length - 1;
    const cell = frontier[index];
    const options = DIRS.flatMap((dir) => {
      const next = neighbourOf(size, cell, dir);
      return next !== null && parent[next] === -1 ? [{ dir, next }] : [];
    });
    if (!options.length) {
      frontier.splice(index, 1);
      continue;
    }
    const { dir, next } = pick(options, random);
    walls[cell] &= ~dir.bit;
    walls[next] &= ~dir.opposite;
    parent[next] = cell;
    frontier.push(next);
  }
  const solution = [goal];
  while (solution[0] !== start) solution.unshift(parent[solution[0]]);
  return { size, walls, solution, theme };
}

/** Whether the rabbit can step from one cell straight into the other. */
export function canStep(maze: Maze, from: number, to: number): boolean {
  return DIRS.some((dir) => neighbourOf(maze.size, from, dir) === to && !(maze.walls[from] & dir.bit));
}
