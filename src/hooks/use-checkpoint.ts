import { useEffect, useRef } from 'react';
import { profileKey } from '@/lib/profiles';
import { useGamificationStore } from '@/stores/gamification-store';
import type { useGameLogic } from './use-game-logic';

const key = profileKey('checkpoint');
type Game = ReturnType<typeof useGameLogic>;
interface Checkpoint<T> {
  version: 1;
  gameId: string;
  id: string;
  score: number;
  total: number;
  mistakes: number;
  elapsed: number;
  data: T;
}

function read<T>(gameId: string): Checkpoint<T> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (
      saved?.version !== 1 ||
      saved.gameId !== gameId ||
      !saved.id ||
      !saved.data ||
      !Number.isFinite(saved.elapsed) ||
      saved.elapsed < 0 ||
      !Number.isSafeInteger(saved.mistakes) ||
      saved.mistakes < 0 ||
      !Number.isInteger(saved.total) ||
      saved.total < 1 ||
      !Number.isFinite(saved.score) ||
      useGamificationStore.getState().gameRecords.some((r) => r.runId === saved.id)
    )
      return null;
    return saved;
  } catch {
    return null;
  }
}

export const canResume = (gameId: string) => !!read(gameId);

// Only write at stable points. A pending transition is replayed from the last
// unscored question rather than awarding a second point after a reload.
export function useCheckpoint<T>(game: Game, data: T, restore: (data: T) => void, stable = true) {
  const initial = useRef({ game, restore });
  useEffect(() => {
    if (new URLSearchParams(location.search).get('resume') !== '1') return;
    const { game, restore } = initial.current;
    const saved = read<T>(game.gameId);
    if (!saved) return;
    restore(saved.data);
    game.start(saved.total, saved);
  }, []);
  useEffect(() => {
    try {
      if (game.state === 'playing' && stable) {
        const snapshot: Checkpoint<T> = { version: 1, gameId: game.gameId, ...game.checkpoint(), data };
        localStorage.setItem(key, JSON.stringify(snapshot));
      } else if (
        game.state === 'success' &&
        JSON.parse(localStorage.getItem(key) ?? 'null')?.gameId === game.gameId
      ) {
        localStorage.removeItem(key);
      }
    } catch {
      /* Play remains available when the quota is exhausted. */
    }
  }, [game, data, stable]);
}
