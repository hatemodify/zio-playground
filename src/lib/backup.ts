import { z } from 'zod';
import { StoreSchema, useProgressStore } from '@/stores/progress-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useGamificationStore } from '@/stores/gamification-store';
import { sceneSchema } from '@/data/playground';
import { usePlaygroundStore } from '@/stores/playground-store';
import { useJourney, journalSchema } from '@/stores/journey-store';
import { addProfile, profileKey, profileId, switchProfile } from './profiles';
import { lessons } from './journey';
import { getLevelForStars } from '@/types/gamification';

export const limit = 8 * 1024 * 1024;
const count = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const label = z.string().min(1).max(120);
const record = z.object({
  gameId: label,
  category: z.enum(['numbers', 'hangul', 'english', 'shapes', 'discovery', 'play']),
  completedAt: z.string().datetime(),
  runId: label.optional(),
  duration: count,
  score: z.number().finite(),
  stars: z.number().int().min(1).max(3),
  difficulty: z.enum(['easy', 'normal', 'hard']).optional(),
  maxScore: count.optional(),
  mistakes: count.optional(),
});
const archive = z.object({
  format: z.literal('kidsedu-v1'),
  savedAt: z.string().datetime(),
  identity: z.string().uuid(),
  progress: StoreSchema.extend({ nickname: z.string().max(10) }).refine(({ items }) =>
    Object.entries(items).every(
      ([id, v]) =>
        Number.isSafeInteger(v.attempts) &&
        v.attempts >= 0 &&
        Number.isFinite(v.bestScore) &&
        lessons.some((l) => l.id === id && v.id === id && v.category === l.category) &&
        (!v.lastPracticedAt || Number.isFinite(Date.parse(v.lastPracticedAt))),
    ),
  ),
  settings: z.object({
    language: z.enum(['ko', 'en']),
    onboarded: z.literal(true),
    stickerBookTheme: z.enum(['boy', 'girl']),
    stickerThemeChosen: z.boolean(),
    sfxEnabled: z.boolean(),
    voiceEnabled: z.boolean(),
    autoRead: z.boolean().default(false),
    volume: z.number().min(0).max(1),
  }),
  gamification: z
    .object({
      totalStars: count,
      streak: count,
      lastLoginDate: z.union([z.string().date(), z.literal('')]),
      stickers: label.array(),
      unlockedGames: label.array(),
      characterOutfits: label.array(),
      blockPopStage: count.max(100),
      gameRecords: record.array(),
    })
    .transform((data) => ({ ...data, level: getLevelForStars(data.totalStars).level })),
  playground: z.object({ scene: sceneSchema }),
  journey: journalSchema,
});
export type Backup = z.infer<typeof archive>;

export function localIdentity() {
  const key = profileKey('identity');
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}

export function snapshot() {
  const data = archive.parse({
    format: 'kidsedu-v1',
    identity: localIdentity(),
    savedAt: new Date().toISOString(),
    settings: useSettingsStore.getState(),
    progress: useProgressStore.getState(),
    gamification: useGamificationStore.getState(),
    playground: usePlaygroundStore.getState(),
    journey: useJourney.getState(),
  });
  const text = JSON.stringify(data);
  if (new Blob([text]).size > limit) throw new Error('Too large');
  return text;
}

export function parseSnapshot(text: string) {
  if (new Blob([text]).size > limit) throw new Error('Too large');
  return archive.parse(JSON.parse(text));
}

export function applySnapshot(data: Backup, replace: boolean) {
  const { settings, progress, gamification, playground, journey, identity } = data;
  const sections = { settings, progress, gamification, playground, journey };
  if (!replace) return addProfile(sections, identity);
  if (identity !== localIdentity()) throw new Error('Different profiles');
  const previous = new Map<string, string | null>();
  try {
    for (const [section, state] of Object.entries(sections)) {
      const key = profileKey(section);
      previous.set(key, localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({ state, version: 1 }));
    }
    localStorage.removeItem(profileKey('checkpoint'));
    switchProfile(profileId);
  } catch (error) {
    for (const [key, value] of [...previous].reverse()) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw error;
  }
}
