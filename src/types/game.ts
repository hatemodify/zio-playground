import type { LearningCategory } from './learning';

export type GameId =
  | 'matching'
  | 'sorting'
  | 'coloring'
  | 'shadow'
  | 'word-builder'
  | 'missing-char'
  | 'size-compare'
  | 'odd-one-out'
  | 'memory-sequence'
  | 'free-draw'
  | 'puzzle'
  | 'connect-dots'
  | 'whack-a-mole'
  | 'juice-math'
  | 'number-compare'
  | 'food-stack'
  | 'daruma'
  | 'little-market'
  | 'rocket-ride'
  | 'tilt-race'
  | 'cookie-runner'
  | 'animal-playground'
  | 'tens-ones'
  | 'number-bonds'
  | 'shape-explorer'
  | 'maze'
  | 'listen-find'
  | 'clock'
  | 'number-rain'
  | 'forest-moves'
  | 'picnic-trip'
  | 'block-pop'
  // Kept only for saved records and imported backups.
  | 'vehicle-missions'
  | 'animal-families'
  | 'picture-words'
  | 'pattern-garden'
  | 'word-pictures'
  | 'first-sound'
  | 'position-words'
  | 'daily-routine'
  | 'mini-festival';

export type GameState = 'ready' | 'playing' | 'success' | 'fail' | 'reward';

export interface GameRecord {
  runId?: string;
  gameId: GameId;
  category: LearningCategory | 'discovery' | 'play';
  score: number;
  stars: number; // 1-3
  completedAt: string;
  difficulty?: 'easy' | 'normal' | 'hard';
  maxScore?: number;
  mistakes?: number;
  duration: number; // seconds
}
