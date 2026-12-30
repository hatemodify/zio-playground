import { profileKey } from '@/lib/profiles';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { sceneSchema, type PlaygroundScene } from '@/data/playground';

const emptyScene = (): PlaygroundScene => ({ theme: 'town', stickers: [] });
interface PlaygroundState {
  scene: PlaygroundScene;
  save: (scene: PlaygroundScene) => void;
  reset: () => void;
}
export const usePlaygroundStore = create<PlaygroundState>()(
  persist(
    (set) => ({
      scene: emptyScene(),
      save: (scene) => set({ scene }),
      reset: () => set({ scene: emptyScene() }),
    }),
    {
      name: profileKey('playground'),
      version: 1,
      merge: (saved, current) => {
        const result = sceneSchema.safeParse((saved as Partial<PlaygroundState> | undefined)?.scene);
        return result.success ? { ...current, scene: result.data } : current;
      },
    },
  ),
);
