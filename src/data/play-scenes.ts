import type { CSSProperties } from 'react';
import type { GameId } from '@/types/game';

const palette = {
  mint: '#cbf4e6',
  butter: '#fff0bf',
  berry: '#ffdfeb',
  lilac: '#e6e1ff',
  sky: '#d8efff',
  peach: '#ffe2cb',
};

const scenes: Partial<Record<GameId, keyof typeof palette>> = {
  'block-pop': 'sky',
  'picnic-trip': 'butter',
  'forest-moves': 'peach',
  'little-market': 'berry',
  'juice-math': 'berry',
  'listen-find': 'mint',
  'tens-ones': 'sky',
  'number-bonds': 'peach',
  clock: 'butter',
  'shape-explorer': 'mint',
  maze: 'sky',
  daruma: 'butter',
  'rocket-ride': 'lilac',
  'tilt-race': 'sky',
  'cookie-runner': 'berry',
  'animal-playground': 'butter',
  matching: 'berry',
  sorting: 'lilac',
  coloring: 'peach',
  'size-compare': 'mint',
  'memory-sequence': 'butter',
  'free-draw': 'sky',
  'whack-a-mole': 'peach',
  'number-compare': 'berry',
  'food-stack': 'mint',
};

export function playScene(id: string) {
  if (!Object.prototype.hasOwnProperty.call(scenes, id)) return;
  const src = '/assets/toys/scenes/' + id + '.webp';
  const tint = palette[scenes[id as GameId]!];
  return { src, style: { '--play-tint': tint, '--play-art': 'url(' + src + ')' } as CSSProperties };
}
