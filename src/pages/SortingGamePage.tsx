import { useCheckpoint } from '@/hooks/use-checkpoint';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import Button from '@/components/ui/Button';
import { CharacterDdori, RewardCelebration } from '@/components/features';
import { useSound } from '@/hooks/use-sound';
import { useGameLogic } from '@/hooks/use-game-logic';
import { shuffled } from '@/data/picture-content';
import { cn } from '@/lib/cn';

const TOTAL_ROUNDS = 5;

export default function SortingGamePage() {
  const navigate = useNavigate();
  const game = useGameLogic({ gameId: 'sorting' });
  const { state: gameState, start, addScore, wrongAnswer, finish, reset, score, calculateStars, earnedStickers } = game;
  const { play } = useSound();

  const [round, setRound] = useState(0);
  const [orderedItems, setOrderedItems] = useState<string[]>([]);
  const [shuffledItems, setShuffledItems] = useState<{ character: string; placed: boolean }[]>([]);
  const [slots, setSlots] = useState<(string | null)[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showReward, setShowReward] = useState(true);
  const nextRound = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fillGap = round >= 2;

  const startRound = useCallback((roundIndex: number) => {
    const count = Math.min(5, roundIndex + 3);
    const source = Array.from({ length: count }, (_, i) => String(i + 1));
    const missing = [1, 3, 0][roundIndex - 2];
    const choices = missing === undefined
      ? source
      : [source[missing], ...shuffled(source.filter((_, i) => i !== missing)).slice(0, 2)];
    setOrderedItems(source);
    setShuffledItems(shuffled(choices).map((character) => ({ character, placed: false })));
    setSlots(source.map((character, index) => missing === undefined || index === missing ? null : character));
    setSelectedIndex(null);
  }, []);

  const startGame = useCallback(() => {
    if (nextRound.current !== null) clearTimeout(nextRound.current);
    setRound(0);
    start(TOTAL_ROUNDS);
    startRound(0);
  }, [start, startRound]);

  useEffect(() => {
    if (gameState === 'ready') startGame();
  }, [gameState, startGame]);
  useEffect(() => () => {
    if (nextRound.current !== null) clearTimeout(nextRound.current);
  }, []);

  useCheckpoint(game, { round, orderedItems, shuffledItems, slots, selectedIndex }, saved => {
    setRound(saved.round);
    setOrderedItems(saved.orderedItems);
    setShuffledItems(saved.shuffledItems);
    setSlots(saved.slots);
    setSelectedIndex(saved.selectedIndex);
  }, slots.includes(null));

  const handleItemClick = useCallback((index: number) => {
    if (shuffledItems[index].placed) return;
    setSelectedIndex(index);
    play('drag_pickup');
  }, [shuffledItems, play]);

  const handleSlotClick = useCallback((slotIndex: number, itemIndex = selectedIndex) => {
    if (itemIndex === null || slots[slotIndex] !== null) return;

    const item = shuffledItems[itemIndex];
    const correctChar = orderedItems[slotIndex];

    if (item.character === correctChar) {
      // Correct placement
      play('drag_drop');
      const newSlots = [...slots];
      newSlots[slotIndex] = item.character;
      setSlots(newSlots);

      const newShuffled = [...shuffledItems];
      newShuffled[itemIndex] = { ...newShuffled[itemIndex], placed: true };
      setShuffledItems(newShuffled);
      setSelectedIndex(null);

      // Check if all placed
      if (newSlots.every((s) => s !== null)) {
        play('correct');
        addScore(1);

        nextRound.current = setTimeout(() => {
          nextRound.current = null;
          if (round + 1 >= TOTAL_ROUNDS) {
            finish();
          } else {
            setRound(round + 1);
            startRound(round + 1);
          }
        }, 800);
      }
    } else {
      // Wrong placement
      wrongAnswer({ prompt:orderedItems.map((char,i) => i===slotIndex ? '?' : char).join(' · '),
        options:shuffledItems.map(item=>item.character), answer:correctChar });
      setSelectedIndex(null);
    }
  }, [selectedIndex, slots, shuffledItems, orderedItems, play, addScore, round, finish, startRound, wrongAnswer]);

  const handleRestart = useCallback(() => {
    setShowReward(true);
    reset();
    startGame();
  }, [reset, startGame]);

  const finalStars = gameState === 'reward' ? calculateStars(score) : 0;

  if (gameState === 'reward') {
    return (
      <div className="flex flex-col items-center gap-6 px-4 pt-8  h-full justify-center">
        <RewardCelebration
          type="game_complete"
          newStickers={earnedStickers}
          stars={finalStars}
          open={showReward}
          onDismiss={() => {
            setShowReward(false);
          }}
        />
        <div className="flex gap-3 pt-4">
          <Button variant="secondary" size="lg" onClick={handleRestart}>다시 하기</Button>
          <Button variant="primary" size="lg" onClick={() => navigate('/games')}>게임 목록</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="toy-title text-xl font-bold text-games">순서 맞추기</h2>
        <span className="text-sm font-medium text-text-medium">
          {round + 1} / {TOTAL_ROUNDS}
        </span>
      </div>

      {/* Progress */}
      <div className="h-2 overflow-hidden rounded-full bg-games/15">
        <motion.div
          className="h-full rounded-full bg-games"
          animate={{ width: `${(round / TOTAL_ROUNDS) * 100}%` }}
        />
      </div>

      {/* Drop slots */}
      <div className="flex flex-col items-center gap-2">
        <span className="text-sm font-medium text-text-medium">{fillGap ? '빈칸에 들어갈 숫자를 찾아요!' : '올바른 순서로 놓아 보세요!'}</span>
        <div className="flex w-full max-w-sm justify-center gap-2">
          {slots.map((slot, i) => (
            <motion.button
              key={i}
              className={cn(
                'flex h-14 w-14 min-w-0 items-center justify-center rounded-xl border-2 border-dashed sm:h-16 sm:w-16',
                'touch-manipulation select-none transition-all',
                slot
                  ? 'border-success bg-success/10 text-success'
                  : selectedIndex !== null
                    ? 'border-games bg-games/10'
                    : 'border-text-light bg-white',
              )}
              data-slot={i}
              disabled={slot !== null}
              onClick={() => handleSlotClick(i)}
              whileTap={{ scale: 0.95 }}
            >
              {slot ? (
                <span className="font-display text-2xl font-bold">{slot}</span>
              ) : (
                <span className="text-xs text-text-medium">{fillGap ? '?' : i + 1}</span>
              )}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Source items */}
      <div className="flex justify-center gap-2" role="group" aria-label="숫자 카드">
        {shuffledItems.map((item, i) => (
          <motion.button
            key={`${item.character}-${i}`}
            className={cn(
              'flex h-14 w-14 items-center justify-center rounded-xl shadow-card sm:h-16 sm:w-16',
              'touch-manipulation select-none transition-all',
              item.placed
                ? 'invisible'
                : selectedIndex === i
                  ? 'bg-games text-white ring-2 ring-games/50 scale-110'
                  : 'bg-white text-games',
            )}
            disabled={item.placed}
            onClick={() => {
              if (!fillGap) { handleItemClick(i); return; }
              const gap = slots.indexOf(null);
              if (gap < 0) return;
              handleSlotClick(gap, i);
            }}
            whileTap={{ scale: 0.9 }}
            layout
          >
            <span className="font-display text-2xl font-bold">{item.character}</span>
          </motion.button>
        ))}
      </div>

      {/* Hint */}
      <div className="flex justify-center">
        <CharacterDdori
          expression={selectedIndex !== null ? 'thinking' : 'encouraging'}
          size="sm"
          message={selectedIndex !== null ? '어디에 놓을까?' : '숫자를 골라봐!'}
        />
      </div>
    </div>
  );
}
