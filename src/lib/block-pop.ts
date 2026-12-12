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
const TILE_CODES: Record<string, TileColor | undefined> = {
  p: 'peach', m: 'mint', b: 'berry', s: 'sky', h: 'honey',
};

const TUTORIAL = [
  { size: 4, goal: 1, rows: ['....', '....', '....', 'mmm.'], pieces: ['dot'] },
  { size: 6, goal: 2, rows: ['.....s', '.....s', '.....s', '.....s', '.....s', 'bbbb..'], pieces: ['pair', 'tall', 'corner'] },
  { size: 8, goal: 3, rows: ['.......s', '.......s', '.......s', '.......s', '.......s', 'hhhhh..s', '.......s', 'mmmmmm..'], pieces: ['pair', 'bar', 'square'] },
] as const satisfies readonly { size: number; goal: number | null; rows: readonly string[]; pieces: readonly Shape[] }[];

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
};

function seededRandom(index: number) {
  let seed = Math.imul(index + 1, 2654435761) >>> 0;
  return (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  };
}

function makeChallenge(index: number): Stage {
  const chapter = CHAPTERS[Math.floor(index / 10)];
  const pick = seededRandom(index);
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
    if (hand.length !== 3 || findLines(board, size).count) continue;

    // Replay legal placements because an early line clear can break a later crossing.
    let check = board;
    let cleared = 0;
    for (let i = 0; i < hand.length; i++) {
      const move = placePiece(check, size, hand[i], solution[i]);
      if (!move) break;
      check = move.board;
      cleared += move.clear.count;
    }
    if (cleared >= chapter.lines) return { size, goal: chapter.lines, board, hand };
  }
  throw new Error(`No verified Block Pop layout for stage ${index + 1}`);
}

export function openStage(index: number): Stage {
  if (index === STAGE_COUNT) {
    const board: Board = Array<null>(64).fill(null);
    return { size: 8, goal: null, board, hand: dealPieces(board, 8, true) };
  }
  const tutorial = TUTORIAL[index];
  if (!tutorial) return makeChallenge(index);
  return {
    size: tutorial.size,
    goal: tutorial.goal,
    board: tutorial.rows.flatMap((row) => [...row].map((code) => TILE_CODES[code] ?? null)),
    hand: tutorial.pieces.map((shape, i): Piece => ({ shape, color: COLORS[i] })),
  };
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
