import { memo } from 'react';
import { motion } from 'motion/react';
import GameArtwork from '@/components/games/GameArtwork';
import { useSettingsStore } from '@/stores/settings-store';

interface GameCardProps {
  gameId: string;
  name: string;
  description: string;
  bestScore: number;
  maxStars?: 2 | 3;
  onClick: () => void;
}

function GameCard({ gameId, name, description, bestScore, maxStars = 3, onClick }: GameCardProps) {
  const en = useSettingsStore((s) => s.language === 'en');
  return <motion.button type="button" aria-label={name} aria-describedby={'goal-' + gameId}
    onClick={onClick} whileTap={{ scale: .975 }} className="game-library-card">
    <GameArtwork gameId={gameId} />
    <span className="library-caption">
      <strong>{name}</strong>
      <span className="game-library-arrow" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.8Q4 1 5.6 2L14 7.1Q15.2 8 14 8.9L5.6 14Q4 15 4 13.2Z"/></svg>
      </span>
    </span>
    <span id={'goal-' + gameId} className="library-description">{description}</span>
    {bestScore > 0 && <span className="library-stars" aria-label={en ? `${bestScore} of ${maxStars} stars` : `획득한 별 ${bestScore} / ${maxStars}`}>
      {Array.from({ length: maxStars }, (_, n) => <span key={n} aria-hidden="true" data-lit={n < bestScore}>★</span>)}
    </span>}
  </motion.button>;
}
export default memo(GameCard);
