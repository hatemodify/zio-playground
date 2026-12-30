import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSound } from '@/hooks/use-sound';
import { useSettingsStore } from '@/stores/settings-store';
import { useGamificationStore } from '@/stores/gamification-store';
import { boardPattern, canPlace, dealPieces, STAGE_COUNT, openStage, pieceCells, pieceSize, placePiece, type Piece, type TileColor } from '@/lib/block-pop';
import BlockPopEffects from '@/components/games/BlockPopEffects';
import '@/styles/block-pop.css';

const COPY = {
  ko: {
    title: '블록 팡팡', library: '게임 목록', stages: ['첫 번째 줄', '가로와 세로', '나란히 연결'], stageSelect: '스테이지 선택', freeLabel: '자유 놀이', stageLabel: (index: number) => `스테이지 ${index + 1}`,
    guides: ['반짝이는 칸에 블록을 놓아요.', '두 칸을 채워 가로와 세로를 함께 지워요.', '빈칸에 블록을 놓아 세 줄을 채워요.', '가로줄이나 세로줄을 마음껏 채워요.'],
    pick: '아래에서 블록을 골라요.', target: '네모 칸에 블록을 놓아요.', retry: '다른 빈칸을 찾아볼까요?',
    shuffle: '새 판', swap: '블록 바꾸기', stuck: '새 블록으로 계속 놀아요.', next: '다음 스테이지', free: '자유 놀이 시작',
    stageDone: '스테이지를 마쳤어요!', allDone: '100스테이지를 모두 마쳤어요!',
    pieces: '블록 조각', board: '블록 보드', empty: '빈칸', filled: '블록 있음',
    cell: (row: number, col: number) => `${row}행 ${col}열`,
    piece: (slot: number, count: number) => `블록 ${slot}, ${count}칸`,
    lines: (lines: number, goal: number | null) => goal === null ? `지운 줄 ${lines}개` : `지운 줄 ${lines} / ${goal}`,
    cleared: (count: number, combo: number) => `${count}줄 팡!${combo > 1 ? ` 연속 ${combo}번!` : ''}`,
  },
  en: {
    title: 'Block Pop', library: 'Game list', stages: ['First line', 'Across and down', 'Line them up'], stageSelect: 'Choose a stage', freeLabel: 'Free play', stageLabel: (index: number) => `Stage ${index + 1}`,
    guides: ['Put the block in the glowing square.', 'Fill two spaces to clear a row and a column together.', 'Place blocks to clear three lines.', 'Fill as many rows or columns as you like.'],
    pick: 'Pick a block below.', target: 'Put the block in the grid.', retry: 'Try another empty space.',
    shuffle: 'Shuffle', swap: 'New blocks', stuck: 'Pick up new blocks to keep playing.', next: 'Next stage', free: 'Start free play',
    stageDone: 'You finished the stage!', allDone: 'You finished all 100 stages!',
    pieces: 'Block pieces', board: 'Block board', empty: 'empty', filled: 'filled',
    cell: (row: number, col: number) => `Row ${row}, column ${col}`,
    piece: (slot: number, count: number) => `Piece ${slot}, ${count} squares`,
    lines: (lines: number, goal: number | null) => goal === null ? `${lines} lines cleared` : `Lines cleared: ${lines} / ${goal}`,
    cleared: (count: number, combo: number) => `Pop! ${count} ${count === 1 ? 'line' : 'lines'}${combo > 1 ? `, ${combo} in a row!` : '!'}`,
  },
};

const TILE_MARK: Record<TileColor, string> = { peach: '◆', mint: '●', berry: '✿', sky: '✦', honey: '♥' };
type Clear = NonNullable<ReturnType<typeof placePiece>>['clear'];

function PieceShape({ piece }: { piece: Piece }) {
  const { width, height } = pieceSize(piece);
  return <span className="bp-shape" style={{ gridTemplateColumns: `repeat(${width}, 1fr)`, gridTemplateRows: `repeat(${height}, 1fr)` }} aria-hidden="true">
    {pieceCells(piece).map(([x, y]) => <span key={`${x},${y}`} className={`bp-block bp-${piece.color}`} style={{ gridArea: `${y + 1} / ${x + 1}` }}>{TILE_MARK[piece.color]}</span>)}
  </span>;
}

type Game = Omit<ReturnType<typeof openStage>, 'hand'> & {
  pattern: string; index: number; lines: number; combo: number; lastClearCount: number; hand: (Piece | null)[];
};

const patternKey = (index: number) => `block-pop:last-board:${index}`;

function setup(index: number, previous?: string): Game {
  try { previous ??= sessionStorage.getItem(patternKey(index)) ?? undefined; } catch { /* Private browsing */ }
  const stage = openStage(index, previous);
  return { ...stage, pattern: boardPattern(stage.board), index, lines: 0, combo: 0, lastClearCount: 0 };
}

export default function BlockPopPage() {
  const language = useSettingsStore((state) => state.language);
  const t = COPY[language === 'en' ? 'en' : 'ko'];
  const { play } = useSound();
  const completeGame = useGamificationStore((state) => state.completeGame);
  const unlockStage = useGamificationStore((state) => state.unlockBlockPopStage);
  const unlocked = useGamificationStore((state) => Math.max(state.blockPopStage,
    state.gameRecords.some((record) => record.gameId === 'block-pop' && !record.runId?.startsWith('block-pop:')) ? 3 : 0));
  const boardRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ id: number; slot: number; x: number; y: number; moved: boolean } | null>(null);
  const started = useRef(Date.now());
  const burstId = useRef(0);
  const [game, setGame] = useState(() => setup(unlocked));
  const [selected, setSelected] = useState<number | null>(0);
  const [focusCell, setFocusCell] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; cell: number; piece: Piece } | null>(null);
  const [message, setMessage] = useState<'retry' | null>(null);
  const [burst, setBurst] = useState<{ id: number; clear: Clear } | null>(null);
  const [popped, setPopped] = useState<number[]>([]);
  const stageDone = game.goal !== null && game.lines >= game.goal;
  const outOfMoves = !stageDone && !game.hand.some((piece) => piece && canPlace(game.board, game.size, piece));
  const active = selected === null ? null : game.hand[selected];
  const suggested = game.index === 0 && !stageDone ? game.solution[0] : null;
  const preview = active && hover !== null && (suggested === null || hover === suggested)
    ? placePiece(game.board, game.size, active, hover) : null;

  useEffect(() => {
    if (game.goal === null) return;
    try { sessionStorage.setItem(patternKey(game.index), game.pattern); } catch { /* Storage is optional. */ }
  }, [game.index, game.pattern, game.goal]);

  useEffect(() => {
    if (!burst) return;
    const timeout = window.setTimeout(() => setBurst(null), 750);
    return () => window.clearTimeout(timeout);
  }, [burst]);

  function changeStage(next: number, focusBoard = true) {
    drag.current = null;
    setGame(setup(next, next === game.index ? game.pattern : undefined));
    setSelected(0);
    setFocusCell(0);
    setHover(null);
    setGhost(null);
    setMessage(null);
    setBurst(null);
    setPopped([]);
    started.current = Date.now();
    if (focusBoard) window.requestAnimationFrame(() => cellRefs.current[0]?.focus({ preventScroll: true }));
  }

  function choose(slot: number, focusBoard = false) {
    if (stageDone || !game.hand[slot]) return;
    setSelected(slot);
    setMessage(null);
    setHover(null);
    play('drag_pickup');
    if (focusBoard) cellRefs.current[focusCell]?.focus();
  }

  function drop(slot: number, index: number) {
    const piece = game.hand[slot];
    if (!piece || stageDone) return;
    const result = suggested === null || index === suggested ? placePiece(game.board, game.size, piece, index) : null;
    if (!result) { setMessage('retry'); return; }

    const { board, clear, placed } = result;
    const lines = game.lines + clear.count;
    const hand = game.hand.map((entry, i) => i === slot ? null : entry);
    const refill = hand.every((entry) => entry === null);
    setGame({ ...game, board, lines, lastClearCount: clear.count, hand: refill ? dealPieces(board, game.size) : hand, combo: clear.count ? game.combo + 1 : 0 });
    setSelected(null);
    setHover(null);
    setMessage(null);
    setPopped(placed);
    if (clear.count) {
      setBurst({ id: ++burstId.current, clear });
      play('match_success');
    } else {
      setBurst(null);
      play('drag_drop');
    }
    if (game.goal !== null && lines >= game.goal) {
      const clearedStage = game.index + 1;
      unlockStage(clearedStage);
      if (game.index >= unlocked && (clearedStage === 3 || clearedStage % 10 === 0)) {
        completeGame({ runId: `block-pop:stage-${clearedStage}`, gameId: 'block-pop', category: 'shapes', score: lines, stars: 3,
          completedAt: new Date().toISOString(), duration: Math.round((Date.now() - started.current) / 1000) });
      }
    }
  }

  function replaceHand() {
    setGame({ ...game, hand: dealPieces(game.board, game.size, true), combo: 0 });
    setSelected(0);
    setHover(null);
    setMessage(null);
    setPopped([]);
    setBurst(null);
    play('card_flip');
  }

  function anchor(event: PointerEvent<HTMLButtonElement>, piece: Piece) {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const pitch = rect.width / game.size;
    const { width, height } = pieceSize(piece);
    const x = event.clientX;
    const y = event.clientY - (event.pointerType === 'touch' && game.index !== 0 ? 28 : 0);
    const inBoard = x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
    const col = Math.round((x - rect.left) / pitch - width / 2);
    const row = Math.round((y - rect.top) / pitch - height / 2);
    const index = inBoard && col >= 0 && col < game.size && row >= 0 && row < game.size ? row * game.size + col : null;
    return { x, y, cell: pitch, index };
  }

  function pickUp(event: PointerEvent<HTMLButtonElement>, slot: number) {
    if (event.button !== 0 || drag.current || stageDone) return;
    drag.current = { id: event.pointerId, slot, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePiece(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const piece = game.hand[current.slot];
    if (!piece || (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6)) return;
    if (!current.moved) choose(current.slot);
    current.moved = true;
    const target = anchor(event, piece);
    setGhost(target ? { ...target, piece } : null);
    setHover(target?.index ?? null);
  }

  function releasePiece(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    setGhost(null);
    setHover(null);
    if (!current.moved) { choose(current.slot); return; }
    const piece = game.hand[current.slot];
    const index = piece ? anchor(event, piece)?.index : null;
    if (index != null) drop(current.slot, index);
  }

  function cancelDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setGhost(null);
    setHover(null);
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    if (!delta) return;
    event.preventDefault();
    const x = Math.max(0, Math.min(game.size - 1, index % game.size + delta[0]));
    const y = Math.max(0, Math.min(game.size - 1, Math.floor(index / game.size) + delta[1]));
    cellRefs.current[y * game.size + x]?.focus();
  }

  const freePlay = game.index === STAGE_COUNT;
  const status = stageDone ? `${t.cleared(game.lastClearCount, game.combo)} ${game.index === STAGE_COUNT - 1 ? t.allDone : t.stageDone}`
    : outOfMoves ? t.stuck : message ? t.retry : burst ? t.cleared(burst.clear.count, game.combo)
      : game.lines === 0 && !popped.length ? (freePlay ? t.guides[3] : t.guides[game.index] ?? t.pick) : active ? t.target : t.pick;

  return (
    <div className="bp-page" data-i18n-ignore>
      <header className="bp-heading">
        <div className="bp-title"><div><h1>{t.title}</h1>{t.stages[game.index] && <p>{t.stages[game.index]}</p>}</div></div>
        <div className="bp-heading-actions">
          <select className="bp-stage-select" aria-label={t.stageSelect} value={game.index}
            onChange={(event) => changeStage(Number(event.currentTarget.value), false)}>
            {Array.from({ length: Math.min(STAGE_COUNT, unlocked + 1) }, (_, index) =>
              <option key={index} value={index}>{t.stageLabel(index)} / {STAGE_COUNT}</option>)}
            {unlocked === STAGE_COUNT && <option value={STAGE_COUNT}>{t.freeLabel}</option>}
          </select>
          <Link to="/games" className="bp-button adventure-back">{t.library}</Link>
        </div>
      </header>
      <div className="bp-layout">
        <section className="bp-play" aria-label={t.board}>
          <div className="bp-progress">
            <strong>{t.lines(game.lines, game.goal)}</strong>
            {!freePlay && <button type="button" className="bp-shuffle" onClick={() => changeStage(game.index, false)}>
              <span aria-hidden="true">↻</span> {t.shuffle}
            </button>}
            {game.goal !== null && <span className="bp-progress-stars" aria-hidden="true">
              {Array.from({ length: game.goal }, (_, i) => <span key={i} className={i < game.lines ? 'bp-star-done' : undefined}>★</span>)}
            </span>}
          </div>
          <div className="bp-board-frame" key={game.pattern} style={{ '--size': game.size } as CSSProperties}>
            <div ref={boardRef} className="bp-board" role="group" aria-label={t.board} onPointerLeave={() => { if (!drag.current) setHover(null); }}>
              {game.board.map((color, index) => {
                const isPreview = !!preview?.placed.includes(index);
                const highlighted = preview?.clear.cells.some((cell) => cell.index === index);
                const displayed = color ?? (isPreview ? active?.color : null);
                return <button key={index} ref={(node) => { cellRefs.current[index] = node; }} type="button"
                  className={`bp-cell${displayed ? ` bp-block bp-${displayed}` : ''}${isPreview ? ' bp-preview' : ''}${highlighted ? ' bp-line-preview' : ''}${suggested === index ? ' bp-suggested' : ''}${color && popped.includes(index) ? ' bp-placed' : ''}`}
                  data-cell={index} data-filled={!!color} data-hint={suggested === index || undefined}
                  aria-label={`${t.cell(Math.floor(index / game.size) + 1, index % game.size + 1)}, ${color ? t.filled : t.empty}`}
                  tabIndex={focusCell === index ? 0 : -1} aria-disabled={stageDone}
                  onFocus={() => { setFocusCell(index); if (!drag.current) setHover(index); }}
                  onKeyDown={(event) => moveFocus(event, index)}
                  onPointerEnter={(event) => { if (event.pointerType === 'mouse' && !drag.current) setHover(index); }}
                  onClick={() => { if (selected !== null) drop(selected, index); }}>
                  <span aria-hidden="true">{displayed ? TILE_MARK[displayed] : suggested === index ? '✦' : null}</span>
                </button>;
              })}
            </div>
            {burst && <BlockPopEffects key={burst.id} size={game.size} clear={burst.clear} />}
          </div>
          <div className="bp-tray">
            {stageDone ? <button className="bp-button adventure-primary" type="button" onClick={() => changeStage(game.index + 1)}>
              {game.index === STAGE_COUNT - 1 ? t.free : t.next}
            </button> : <div className="bp-hand" role="group" aria-label={t.pieces}>
              {Array.from({ length: 3 }, (_, slot) => {
                const piece = game.hand[slot];
                return <button className="bp-piece" data-shape={piece?.shape} data-turned={piece?.turned} key={slot} type="button" disabled={!piece}
                  aria-label={t.piece(slot + 1, piece ? pieceCells(piece).length : 0)} aria-pressed={selected === slot}
                  onPointerDown={(event) => pickUp(event, slot)} onPointerMove={movePiece}
                  onPointerUp={releasePiece} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}
                  onClick={(event) => { if (event.detail === 0) choose(slot, true); }}>
                  {piece && <PieceShape piece={piece} />}
                </button>;
              })}
            </div>}
            {outOfMoves && <button className="bp-button adventure-primary" type="button" onClick={replaceHand}>{t.swap}</button>}
          </div>
          <p className={`bp-feedback${burst ? ' bp-celebrate' : ''}`} role="status">{status}</p>
        </section>
      </div>
      {ghost && <div className="bp-ghost" style={{ left: ghost.x, top: ghost.y, '--unit': `${ghost.cell - 4}px` } as CSSProperties}><PieceShape piece={ghost.piece} /></div>}
    </div>
  );
}
