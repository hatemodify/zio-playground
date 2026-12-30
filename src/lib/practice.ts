import { shuffled } from '@/data/picture-content';
import type { PracticeCard } from '@/stores/journey-store';

export function mathCard(prompt: string, n: number, options = [Math.max(0, n - 1), n, n + 1]): PracticeCard {
  return { prompt, answer: String(n), options: shuffled([...new Set(options.concat(n))]).map(String) };
}
