import { HANGUL_DATA } from '@/data/hangul';
import { NUMBERS_DATA } from '@/data/numbers';
import { ENGLISH_DATA } from '@/data/english';
import { SHAPES_DATA } from '@/data/shapes';
import type { ProgressItem } from '@/types/learning';
import type { GameId, GameRecord } from '@/types/game';
import type { PictureId } from '@/data/picture-content';
import { localDate } from './local-date';

export const lessons = [...NUMBERS_DATA, ...HANGUL_DATA, ...ENGLISH_DATA, ...SHAPES_DATA].map((item) => ({
  id: item.id,
  character: item.character,
  category: item.category,
  label:
    'word' in item
      ? item.word
      : 'representativeWord' in item
        ? item.representativeWord
        : 'koreanName' in item
          ? item.koreanName
          : item.name,
  path: '/' + item.category + '/' + item.id.slice(item.id.indexOf('-') + 1),
}));

export function nextLessons(items: Record<string, ProgressItem>) {
  const choices = lessons.filter((item) => !items[item.id]?.completed);
  const first = choices.filter((item, i) => choices.findIndex((x) => x.category === item.category) === i);
  return first.concat(choices.filter((item) => !first.includes(item))).slice(0, 5);
}

export const worlds = [
  {
    ko: '숫자 들판',
    en: 'Number Meadow',
    friend: 'rabbit',
    ids: ['number-1', 'number-2', 'number-3'],
    game: 'little-market',
  },
  {
    ko: '글자 숲',
    en: 'Letter Forest',
    friend: 'fox',
    ids: ['hangul-ㄱ', 'hangul-ㅏ', 'hangul-가'],
    game: 'matching',
  },
  {
    ko: '모양 호수',
    en: 'Shape Lake',
    friend: 'penguin',
    ids: ['shape-circle', 'shape-triangle', 'shape-square'],
    game: 'shape-explorer',
  },
  {
    ko: '알파벳 언덕',
    en: 'ABC Hill',
    friend: 'koala',
    ids: ['english-A', 'english-B', 'english-C'],
    game: 'listen-find',
  },
  {
    ko: '소풍 동산',
    en: 'Picnic Park',
    friend: 'panda',
    ids: ['number-4', 'hangul-사', 'shape-star'],
    game: 'picnic-trip',
  },
] satisfies { ko: string; en: string; friend: PictureId; ids: string[]; game: GameId }[];

export function worldLink(id: GameId) {
  const search = id === 'listen-find' ? '?lang=en' : id === 'matching' ? '?category=hangul' : '';
  return '/games/' + id + search;
}

export function getWorlds(items: Record<string, ProgressItem>, records: GameRecord[]) {
  const played = new Set(records
    .filter((r) => r.gameId !== 'matching' || r.category === 'hangul')
    .map((r) => r.gameId));
  // Children who finished the previous Letter Forest challenge keep the next world open.
  if (played.has('first-sound')) played.add('matching');
  return worlds.map((world) => {
    const stops = world.ids.map((id) => lessons.find((l) => l.id === id)!);
    const done = stops.filter((l) => items[l.id]?.completed).length + Number(played.has(world.game));
    return { ...world, stops, done, played: played.has(world.game), cleared: done === stops.length + 1 };
  });
}

export function dailyCourse(items: Record<string, ProgressItem>, records: GameRecord[], ids: string[]) {
  const today = localDate();
  const done = new Set(ids);
  const practiced = lessons.filter((l) => done.has(l.id));
  const first = practiced[0] ?? nextLessons(items)[0] ?? lessons[0];
  const second =
    practiced[1] ??
    nextLessons(items).find((l) => l.category !== first.category) ??
    lessons.find((l) => l.category !== first.category)!;
  const played = records.some((r) => localDate(new Date(r.completedAt)) === today);
  const seen = new Set<GameId>();
  const retry = [...records].reverse().find((r) => {
    if (seen.has(r.gameId)) return false;
    seen.add(r.gameId);
    return r.stars < 3 && worlds.some((w) => w.game === r.gameId);
  });
  const game = retry?.gameId ?? worlds[new Date().getDay() % worlds.length].game;
  return {
    first,
    second,
    game,
    played,
    done: Math.min(2, practiced.length) + Number(played),
    next:
      practiced.length === 0
        ? first.path
        : practiced.length === 1
          ? second.path
          : played
            ? '/journey'
            : worldLink(game),
  };
}

export const hats = { none: '', flower: '🌼', bow: '🎀', crown: '👑' };
