import { memo } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

type DdoriExpression = 'happy' | 'excited' | 'encouraging' | 'thinking' | 'celebrating' | 'sleeping';
type DdoriSize = 'sm' | 'md' | 'lg';

interface CharacterDdoriProps {
  expression?: DdoriExpression;
  message?: string;
  size?: DdoriSize;
  animated?: boolean;
  className?: string;
}

const sizeConfig: Record<DdoriSize, { container: number; bear: number }> = {
  sm: { container: 48, bear: 40 },
  md: { container: 80, bear: 68 },
  lg: { container: 120, bear: 100 },
};

function CharacterDdori({
  expression = 'happy',
  message,
  size = 'md',
  animated = true,
  className,
}: CharacterDdoriProps) {
  const config = sizeConfig[size];

  return (
    <div className={cn('inline-flex flex-col items-center gap-2', className)}>
      {/* Character */}
      <motion.div
        className="relative"
        animate={
          animated
            ? expression === 'sleeping'
              ? { y: [0, -3, 0], rotate: [-2, 2, -2] }
              : { y: [0, -8, 0] }
            : undefined
        }
        transition={
          animated
            ? { duration: 2, repeat: Infinity, ease: 'easeInOut' }
            : undefined
        }
      >
        <img width={config.bear} height={config.bear} src={`/assets/toys/items/bear${expression === 'happy' ? '' : '-' + expression}.webp`} alt="" draggable={false} />

        {/* ZZZ for sleeping */}
        {expression === 'sleeping' && (
          <motion.div
            className="absolute -right-2 -top-2 font-display text-sm font-bold text-text-light"
            animate={{ opacity: [0, 1, 0], y: [0, -8] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            Z z z
          </motion.div>
        )}
      </motion.div>

      {/* Speech bubble */}
      {message && (
        <motion.div
          className={cn(
            'relative max-w-[200px] rounded-radius-lg bg-white px-4 py-3 shadow-card',
            'text-center text-sm font-medium text-text-dark',
          )}
          initial={{ opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          {message}
          {/* Tail */}
          <div className="absolute -top-2 left-1/2 -translate-x-1/2">
            <div className="h-0 w-0 border-x-[8px] border-b-[8px] border-x-transparent border-b-white" />
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default memo(CharacterDdori);
