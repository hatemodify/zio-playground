export type TileColor = 'peach' | 'mint' | 'berry' | 'sky' | 'honey';
export type Board = (TileColor | null)[];
type Point = readonly [x: number, y: number];

const SHAPES = {
  dot: [[0, 0]],
  pair: [[0, 0], [1, 0]],
  tall: [[0, 0], [0, 1]],
  bar: [[0, 0], [1, 0], [2, 0]],
  corner: [[0, 0], [0, 1], [1, 1]],
  square: [[0, 0], [1, 0], [0, 1], [1, 1]],
  tee: [[0, 0], [1, 0], [2, 0], [1, 1]],
} as const satisfies Record<string, readonly Point[]>;

type Shape = keyof typeof SHAPES;
export type Piece = { shape: Shape; color: TileColor; turned?: boolean };
const COLORS: TileColor[] = ['peach', 'mint', 'berry', 'sky', 'honey'];
export const STAGE_COUNT = 100;

const CHAPTERS: readonly { lines: number; crossing: boolean; shapes: readonly Shape[] }[] = [
  { lines: 2, crossing: false, shapes: ['dot', 'pair', 'bar'] },
  { lines: 2, crossing: false, shapes: ['pair', 'tall', 'corner', 'square'] },
  { lines: 2, crossing: true, shapes: ['pair', 'tall', 'bar', 'corner'] },
  { lines: 3, crossing: false, shapes: ['bar', 'corner', 'square', 'tee'] },
  { lines: 3, crossing: true, shapes: ['pair', 'bar', 'corner', 'square'] },
  { lines: 3, crossing: true, shapes: ['bar', 'corner', 'square', 'tee'] },
  { lines: 4, crossing: false, shapes: ['bar', 'corner', 'square', 'tee'] },
  { lines: 4, crossing: true, shapes: ['bar', 'corner', 'square', 'tee'] },
  { lines: 4, crossing: true, shapes: ['corner', 'square', 'tee'] },
  { lines: 4, crossing: true, shapes: ['bar', 'corner', 'square', 'tee'] },
];

type Stage = {
  size: number;
  goal: number | null;
  board: Board;
  hand: Piece[];
  solution: number[];
};

function seededRandom(index: number, roundSeed: number) {
  let seed = (Math.imul(index + 1, 2654435761) ^ roundSeed) >>> 0;
  return (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  };
}

type PickIndex = ReturnType<typeof seededRandom>;

// Move the lesson around the board, keeping the same one- or two-move demonstration.
function makeTutorial(index: number, pick: PickIndex): Stage {
  const size = 4 + index * 2;
  const board: Board = Array<null>(size * size).fill(null);
  const turned = pick(2) === 1;
  const at = (x: number, y: number) => turned ? x * size + y : y * size + x;
  const row = pick(size);
  const gap = pick(size - (index === 0 ? 0 : 1));
  const solution = [at(gap, row)];
  const shapes: Shape[] = index === 0 ? ['dot'] : index === 1 ? ['pair', 'tall', 'corner'] : ['pair', 'bar', 'square'];
  const hand = shapes.map((shape, i) => ({ shape, color: COLORS[i], turned }));

  for (let x = 0; x < size; x++) board[at(x, row)] = 'mint';
  board[at(gap, row)] = null;
  if (index > 0) {
    const col = gap + pick(2);
    board[at(gap + 1, row)] = null;
    for (let y = 0; y < size; y++) if (y !== row) board[at(col, y)] = 'sky';
    if (index === 2) {
      // The crossing removes one of the three squares needed by the bar.
      const other = (row + 1 + pick(size - 1)) % size;
      const left = Math.max(0, Math.min(size - 3, col - pick(3)));
      for (let x = 0; x < size; x++) {
        if (x < left || x >= left + 3) board[at(x, other)] = 'honey';
      }
      solution.push(at(left, other));
    }
  }
  return { size, board, hand, goal: index + 1, solution };
}

function makeChallenge(index: number, pick: PickIndex): Stage | null {
  const chapter = CHAPTERS[Math.floor(index / 10)];
  const size = 8;
  const blank = (): Board => Array<TileColor | null>(size * size).fill(null);
  for (let attempt = 0; attempt < 200; attempt++) {
    const board = blank();
    const turn = pick(2) === 1;
    const across = chapter.crossing ? chapter.lines - (chapter.lines === 4 ? 2 : 1) : chapter.lines;
    const down = chapter.lines - across;
    const at = (x: number, y: number) => turn ? x * size + y : y * size + x;
    const firstRow = pick(size - across + 1);
    const firstCol = pick(size - down + 1);
    for (let row = firstRow; row < firstRow + across; row++) {
      for (let x = 0; x < size; x++) board[at(x, row)] = COLORS[pick(COLORS.length)];
    }
    for (let col = firstCol; col < firstCol + down; col++) {
      for (let y = 0; y < size; y++) board[at(col, y)] = COLORS[pick(COLORS.length)];
    }

    // Scatter extra tiles outside the target lines, never in the solution slots.
    const spare = board.flatMap((cell, i) => cell ? [] : [i]);
    const unclaimed: Board = board.map((cell) => cell ? null : 'mint');
    const hand: Piece[] = [];
    const solution: number[] = [];
    for (let i = 0; i < 3; i++) {
      const piece = { shape: chapter.shapes[pick(chapter.shapes.length)], color: COLORS[(index + i) % COLORS.length], turned: pick(2) === 1 };
      const candidates = unclaimed.flatMap((value, origin) => {
        if (value) return [];
        const cells = placement(unclaimed, size, piece, origin);
        return cells ? [{ origin, cells }] : [];
      });
      if (!candidates.length) break;
      const { cells, origin } = candidates[pick(candidates.length)];
      for (const cell of cells) {
        unclaimed[cell] = 'mint';
        board[cell] = null;
      }
      hand.push(piece);
      solution.push(origin);
    }
    if (hand.length !== 3) continue;
    const scatter = 2 + pick(2 + Math.floor(index / 15));
    for (let i = 0; i < scatter; i++) {
      const [cell] = spare.splice(pick(spare.length), 1);
      board[cell] = COLORS[pick(COLORS.length)];
    }
    if (findLines(board, size).count) continue;

    // Replay legal placements because an early line clear can break a later crossing.
    let check = board;
    let cleared = 0;
    for (let i = 0; i < hand.length; i++) {
      const move = placePiece(check, size, hand[i], solution[i]);
      if (!move) break;
      check = move.board;
      cleared += move.clear.count;
    }
    if (cleared >= chapter.lines) return { size, goal: chapter.lines, board, hand, solution };
  }
  return null;
}

export function boardPattern(board: Board) {
  return board.map((color) => color ? '1' : '0').join('');
}

export function openStage(index: number, previous?: string | null, seed = Math.floor(Math.random() * 2 ** 32)): Stage {
  if (index === STAGE_COUNT) {
    const board: Board = Array<null>(64).fill(null);
    return { size: 8, goal: null, board, hand: dealPieces(board, 8, true), solution: [] };
  }
  // Retry collisions, then use two independently verified seeds if a search exhausted its budget.
  for (const roundSeed of [seed, seed ^ 0x9e3779b9, 0, 0x12345678]) {
    const pick = seededRandom(index, roundSeed);
    const stage = index < 3 ? makeTutorial(index, pick) : makeChallenge(index, pick);
    if (stage && boardPattern(stage.board) !== previous) return stage;
  }
  throw new Error(`No verified Block Pop layout for stage ${index + 1}`);
}

export function pieceCells(piece: Piece): readonly Point[] {
  const cells = SHAPES[piece.shape];
  return piece.turned ? cells.map(([x, y]) => [y, x] as const) : cells;
}

export function pieceSize(piece: Piece) {
  const cells = pieceCells(piece);
  return { width: Math.max(...cells.map(([x]) => x)) + 1, height: Math.max(...cells.map(([, y]) => y)) + 1 };
}

export function placement(board: Board, size: number, piece: Piece, origin: number): number[] | null {
  if (origin < 0 || origin >= board.length) return null;
  const x = origin % size;
  const y = Math.floor(origin / size);
  const points = pieceCells(piece);
  if (points.some(([dx, dy]) => x + dx >= size || y + dy >= size)) return null;
  const indices = points.map(([dx, dy]) => (y + dy) * size + x + dx);
  return indices.some((i) => board[i] !== null) ? null : indices;
}

export function findLines(board: Board, size: number) {
  const rows: number[] = [];
  const columns: number[] = [];
  for (let i = 0; i < size; i++) {
    if (board.slice(i * size, (i + 1) * size).every(Boolean)) rows.push(i);
    if (Array.from({ length: size }, (_, row) => board[row * size + i]).every(Boolean)) columns.push(i);
  }
  const cells = board.flatMap((color, i) =>
    color && (rows.includes(Math.floor(i / size)) || columns.includes(i % size))
      ? [{ index: i, color }] : []);
  return { rows, columns, cells, count: rows.length + columns.length };
}

export function placePiece(board: Board, size: number, piece: Piece, origin: number) {
  const placed = placement(board, size, piece, origin);
  if (!placed) return null;
  const next = [...board];
  placed.forEach((i) => { next[i] = piece.color; });
  const clear = findLines(next, size);
  clear.cells.forEach(({ index }) => { next[index] = null; });
  return { board: next, placed, clear };
}

export function canPlace(board: Board, size: number, piece: Piece): boolean {
  return board.some((tile, i) => tile === null && placement(board, size, piece, i) !== null);
}

export function dealPieces(board: Board, size: number, allFit = false): Piece[] {
  const shapes: Shape[] = ['dot', 'pair', 'tall', 'bar', 'corner', 'square', 'tee'];
  const fitting = shapes.filter((shape) => canPlace(board, size, { shape, color: 'mint' }));
  const pick = (pool: Shape[]) => pool[Math.floor(Math.random() * pool.length)] ?? 'dot';
  return Array.from({ length: 3 }, (_, i) => ({
    shape: pick(i === 0 || allFit ? fitting : shapes),
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }));
}
