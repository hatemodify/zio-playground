import { memo } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import ProgressRing from '@/components/ui/ProgressRing';
import type { LearningCategory } from '@/types/learning';
import { GAME_CONFIGS } from '@/data/game-configs';
import { CATEGORY_LABELS, CATEGORY_TOTALS } from '@/types/learning';

interface CategoryCardProps {
  category: LearningCategory | 'games';
  title?: string;
  progress: number; // completed count
  total?: number;
  icon?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

const categoryConfig: Record<string, { bg: string; color: string; ringColor: string; gradient: string }> = {
  numbers: {
    bg: 'bg-numbers/12',
    color: 'text-numbers',
    ringColor: 'var(--color-numbers)',
    gradient: 'from-numbers/20 to-numbers/5',
  },
  hangul: {
    bg: 'bg-hangul/12',
    color: 'text-hangul',
    ringColor: 'var(--color-hangul)',
    gradient: 'from-hangul/20 to-hangul/5',
  },
  english: {
    bg: 'bg-english/12',
    color: 'text-english',
    ringColor: 'var(--color-english)',
    gradient: 'from-english/20 to-english/5',
  },
  shapes: {
    bg: 'bg-shapes/12',
    color: 'text-shapes',
    ringColor: 'var(--color-shapes)',
    gradient: 'from-shapes/20 to-shapes/5',
  },
  games: {
    bg: 'bg-games/12',
    color: 'text-games',
    ringColor: 'var(--color-games)',
    gradient: 'from-games/20 to-games/5',
  },
};

const covers = {
  numbers: 'sorting', hangul: 'hangul', english: 'english', shapes: 'shape-explorer', games: 'village',
};

function CategoryCard({
  category,
  title,
  progress,
  total,
  icon,
  onClick,
  className,
}: CategoryCardProps) {
  const config = categoryConfig[category];
  const displayTitle = title ?? (category === 'games' ? '게임' : CATEGORY_LABELS[category as LearningCategory]);
  const displayTotal = total ?? (category === 'games' ? GAME_CONFIGS.length : CATEGORY_TOTALS[category as LearningCategory]);
  const percentage = displayTotal > 0 ? Math.round((progress / displayTotal) * 100) : 0;

  return (
    <motion.button
      className={cn(
        'relative flex min-h-[140px] w-full flex-col items-center justify-center gap-3 overflow-hidden',
        'rounded-card p-4 shadow-card',
        'bg-gradient-to-br',
        config.gradient,
        'touch-manipulation select-none',
        'transition-shadow duration-200 hover:shadow-card-hover',
        config.color,
        className,
      )}
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      aria-label={`${displayTitle} - ${progress}/${displayTotal} 완료`}
    >
      {/* Icon */}
      <div className="flex h-20 w-full items-center justify-center">
        {icon ?? <img className="h-full w-full object-contain" src={'/assets/toys/scenes/' + covers[category] + '.webp'} alt="" />}
      </div>

      {/* Title */}
      <span className="font-display text-lg font-bold text-text-dark">
        {displayTitle}
      </span>

      {/* Progress */}
      <div className="absolute right-3 top-3">
        <ProgressRing
          progress={percentage}
          size="sm"
          color={config.ringColor}
        >
          <span className="text-[9px] font-bold text-text-medium">
            {progress}/{displayTotal}
          </span>
        </ProgressRing>
      </div>
    </motion.button>
  );
}

export default memo(CategoryCard);
