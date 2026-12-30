import { useState, useCallback, useRef, useEffect } from 'react';
import type { Difficulty } from '@/components/games/AdventureFrame';
import { useJourney, type PracticeCard } from '@/stores/journey-store';
import type { GameState, GameId } from '@/types/game';
import type { LearningCategory } from '@/types/learning';
import { useSound } from './use-sound';
import { useGamificationStore } from '@/stores/gamification-store';

interface UseGameLogicOptions {
  gameId: GameId;
  difficulty?: Difficulty;
  category?: LearningCategory | 'discovery' | 'play';
}

export function recommendedDifficulty(gameId: GameId): Difficulty {
  const recent = useGamificationStore
    .getState()
    .gameRecords.filter((r) => r.gameId === gameId && r.difficulty)
    .slice(-2);
  const last = recent[recent.length - 1];
  const level = last?.difficulty ?? 'easy';
  if (last?.stars === 1) return level === 'hard' ? 'normal' : 'easy';
  if (recent.length === 2 && recent.every((r) => r.stars === 3 && r.difficulty === level))
    return level === 'easy' ? 'normal' : 'hard';
  return level;
}

/** One completion transaction per round, independent of reward dismissal. */
export function useGameLogic({ gameId, difficulty, category = 'numbers' }: UseGameLogicOptions) {
  const [state, setState] = useState<GameState>('ready');
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [earnedStickers, setEarnedStickers] = useState<string[]>([]);
  const mistakes = useRef(0);
  const scoreRef = useRef(0);
  const totalRef = useRef(0);
  const roundRef = useRef({ id: '', startedAt: 0, finished: true });
  const rewardTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { play } = useSound();
  const completeGame = useGamificationStore((s) => s.completeGame);
  const clearRewardTimer = useCallback(() => {
    if (rewardTimer.current) clearTimeout(rewardTimer.current);
    rewardTimer.current = null;
  }, []);
  useEffect(
    () => () => {
      roundRef.current.finished = true;
      clearRewardTimer();
    },
    [clearRewardTimer],
  );

  const checkpoint = () => ({
    id: roundRef.current.id,
    elapsed: Math.max(0, Date.now() - roundRef.current.startedAt),
    score: scoreRef.current,
    total: totalRef.current,
    mistakes: mistakes.current,
  });
  const start = useCallback(
    (total: number, saved?: Omit<ReturnType<typeof checkpoint>, 'total'>) => {
      clearRewardTimer();
      roundRef.current = {
        id: saved?.id ?? crypto.randomUUID(),
        startedAt: Date.now() - (saved?.elapsed ?? 0),
        finished: false,
      };
      scoreRef.current = saved?.score ?? 0;
      mistakes.current = saved?.mistakes ?? 0;
      totalRef.current = total;
      setState('playing');
      setScore(scoreRef.current);
      setMaxScore(total);
      setElapsed(0);
      setEarnedStickers([]);
    },
    [clearRewardTimer],
  );

  const addScore = useCallback(
    (points = 1) => {
      if (roundRef.current.finished) return;
      scoreRef.current += points;
      setScore(scoreRef.current);
      play('correct');
    },
    [play],
  );
  const wrongAnswer = useCallback(
    (question?: PracticeCard) => {
      if (roundRef.current.finished) return;
      mistakes.current++;
      if (question) useJourney.getState().miss(gameId, question);
      play('wrong');
    },
    [play, gameId],
  );
  const calculateStars = useCallback((currentScore: number) => {
    if (totalRef.current === 0) return 1;
    const ratio = currentScore / totalRef.current;
    return ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
  }, []);

  const finish = useCallback(
    (finalScore?: number) => {
      const round = roundRef.current;
      if (round.finished) return;
      round.finished = true;
      const actualScore = finalScore ?? scoreRef.current;
      scoreRef.current = actualScore;
      setScore(actualScore);
      const duration = Math.max(0, Math.round((Date.now() - round.startedAt) / 1000));
      setElapsed(duration);
      setEarnedStickers(
        completeGame({
          runId: round.id,
          gameId,
          category,
          score: actualScore,
          maxScore: totalRef.current,
          mistakes: mistakes.current,
          difficulty,
          stars: calculateStars(actualScore),
          duration,
          completedAt: new Date().toISOString(),
        }),
      );
      setState('success');
      play('level_up');
      rewardTimer.current = setTimeout(() => setState('reward'), 350);
    },
    [gameId, category, difficulty, calculateStars, completeGame, play],
  );

  const reset = useCallback(() => {
    clearRewardTimer();
    roundRef.current.finished = true;
    scoreRef.current = 0;
    setState('ready');
    setScore(0);
    setElapsed(0);
    setEarnedStickers([]);
  }, [clearRewardTimer]);

  return {
    gameId,
    checkpoint,
    state,
    score,
    maxScore,
    elapsed,
    earnedStickers,
    start,
    addScore,
    wrongAnswer,
    finish,
    reset,
    calculateStars,
  };
}
