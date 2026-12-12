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
export type Piece = { shape: Shape; color: TileColor };
const COLORS: TileColor[] = ['peach', 'mint', 'berry', 'sky', 'honey'];
const TILE_CODES: Record<string, TileColor | undefined> = {
  p: 'peach', m: 'mint', b: 'berry', s: 'sky', h: 'honey',
};

const STAGES = [
  { size: 4, goal: 1, rows: ['....', '....', '....', 'mmm.'], pieces: ['dot'] },
  { size: 6, goal: 2, rows: ['.....s', '.....s', '.....s', '.....s', '.....s', 'bbbb..'], pieces: ['pair', 'tall', 'corner'] },
  { size: 8, goal: 3, rows: ['.......s', '.......s', '.......s', '.......s', '.......s', 'hhhhh..s', '.......s', 'mmmmmm..'], pieces: ['pair', 'bar', 'square'] },
  { size: 8, goal: null, rows: Array<string>(8).fill('........'), pieces: ['pair', 'corner', 'square'] },
] as const satisfies readonly { size: number; goal: number | null; rows: readonly string[]; pieces: readonly Shape[] }[];

export const LAST_LEARNING_STAGE = STAGES.length - 2;

export function openStage(index: number) {
  const stage = STAGES[index];
  return {
    size: stage.size,
    goal: stage.goal,
    board: stage.rows.flatMap((row) => [...row].map((code) => TILE_CODES[code] ?? null)),
    hand: stage.pieces.map((shape, i): Piece => ({ shape, color: COLORS[i] })),
  };
}

export function pieceCells(piece: Piece): readonly Point[] {
  return SHAPES[piece.shape];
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
