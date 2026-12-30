import { GAME_CONFIGS } from '@/data/game-configs';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { z } from 'zod';
import { localDate } from '@/lib/local-date';
import { profileKey } from '@/lib/profiles';
import { hasPicture, type PictureId } from '@/data/picture-content';
import type { GameId } from '@/types/game';

const picture = z.custom<PictureId>((v) => typeof v === 'string' && /^[a-z0-9-]+$/.test(v) && hasPicture(v));
const label = z.string().min(1).max(200);
const card = z
  .object({
    prompt: label,
    english: label.optional(),
    answer: label,
    options: label.array().min(2).max(12),
    clip: z
      .string()
      .regex(/^[a-zA-Z0-9-]+$/)
      .optional(),
    picture: picture.optional(),
    pictures: picture.array().max(12).optional(),
    clock: z.number().int().min(0).max(719).optional(),
    hint: label.optional(),
    sequence: picture.array().max(12).optional(),
    place: z.enum(['위', '아래', '안', '뒤', '앞', '옆']).optional(),
  })
  .refine((q) => q.options.includes(q.answer) && (!q.pictures || q.pictures.length === q.options.length));
export type PracticeCard = z.infer<typeof card>;
export const journalSchema = z.object({
  lesson: label.nullable(),
  game: label.nullable(),
  friend: picture,
  hat: z.enum(['none', 'bow', 'crown', 'flower']),
  days: z.record(z.string().date(), label.array().max(300)),
  misses: z
    .array(
      z.object({
        gameId: label,
        question: card,
        count: z.number().int().positive(),
        due: z.string().date().optional(),
        stage: z.union([z.literal(1), z.literal(2)]).optional(),
      }),
    )
    .max(40),
});
const initial: z.infer<typeof journalSchema> = {
  lesson: null,
  game: null,
  days: {},
  friend: 'bear',
  hat: 'none',
  misses: [],
};

interface Journal extends z.infer<typeof journalSchema> {
  visit: (key: 'lesson' | 'game', id: string) => void;
  trace: (id: string) => void;
  miss: (gameId: GameId, question: PracticeCard) => void;
  solve: (neededHelp: boolean) => void;
  reset: () => void;
}

export function dueQuestions(misses: Journal['misses'], today = localDate()) {
  return misses.filter((m) => (!m.due || m.due <= today) && GAME_CONFIGS.some((g) => g.id === m.gameId));
}

export const useJourney = create<Journal>()(
  persist(
    (set) => ({
      ...initial,
      visit: (key, id) => set({ [key]: id }),
      trace: (id) =>
        set((state) => {
          const today = localDate();
          const days = { ...state.days, [today]: [...new Set([...(state.days[today] ?? []), id])] };
          return {
            days: Object.fromEntries(
              Object.entries(days)
                .sort(([a], [b]) => b.localeCompare(a))
                .slice(0, 90),
            ),
          };
        }),
      miss: (gameId, question) =>
        set((state) => {
          if (!card.safeParse(question).success) return state;
          const previous = state.misses.find(
            (m) =>
              m.gameId === gameId &&
              m.question.prompt === question.prompt &&
              m.question.answer === question.answer &&
              m.question.clip === question.clip &&
              m.question.picture === question.picture &&
              m.question.sequence?.join() === question.sequence?.join() &&
              m.question.options.slice().sort().join() === question.options.slice().sort().join(),
          );
          return {
            misses: [
              ...state.misses.filter((m) => m !== previous),
              { gameId, question, count: (previous?.count ?? 0) + 1 },
            ].slice(-40),
          };
        }),
      solve: (neededHelp) =>
        set((state) => {
          const current = dueQuestions(state.misses)[0];
          if (!current) return state;
          const misses = state.misses.filter((m) => m !== current);
          // Revisit after one day and three days. A retry starts the spacing over.
          if (current.stage === 2 && !neededHelp) return { misses };
          const stage = neededHelp || !current.stage ? 1 : 2;
          const next = new Date();
          next.setDate(next.getDate() + (stage === 1 ? 1 : 3));
          misses.push({ ...current, due: localDate(next), stage });
          return { misses };
        }),
      reset: () => set(initial),
    }),
    {
      name: profileKey('journey'),
      version: 1,
      merge: (saved, current) => ({ ...current, ...(journalSchema.safeParse(saved).data ?? initial) }),
    },
  ),
);
