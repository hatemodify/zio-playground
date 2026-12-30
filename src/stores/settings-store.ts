import { profileKey } from '@/lib/profiles';
import { create, type StateCreator } from 'zustand';
import { persist } from 'zustand/middleware';

export type AppLanguage = 'ko' | 'en';
export type StickerBookTheme = 'boy' | 'girl';

interface SettingsState {
  sfxEnabled: boolean;
  autoRead: boolean;
  voiceEnabled: boolean; // pre-recorded voice clips (letters, words, prompts)
  volume: number;       // 0 ~ 1, sound-effects volume
  onboarded: boolean;
  language: AppLanguage;
  stickerBookTheme: StickerBookTheme;
  stickerThemeChosen: boolean;

  // Actions
  toggleSfx: () => void;
  toggleVoice: () => void;
  toggleAutoRead: () => void;
  setVolume: (volume: number) => void;
  completeOnboarding: () => void;
  setLanguage: (language: AppLanguage) => void;
  setStickerBookTheme: (theme: StickerBookTheme) => void;
  resetSettings: () => void;
}

const initialState = {
  sfxEnabled: true,
  voiceEnabled: true,
  autoRead: false,
  volume: 0.8,
  onboarded: false,
  language: 'ko' as AppLanguage,
  stickerBookTheme: 'boy' as StickerBookTheme,
  stickerThemeChosen: false,
};

export const useSettingsStore = create<SettingsState>()(
  persist<SettingsState>(
    (set) => ({
      ...initialState,

      toggleSfx: () => set((state) => ({ sfxEnabled: !state.sfxEnabled })),

      toggleAutoRead: () => set((state) => ({ autoRead: !state.autoRead })),
      toggleVoice: () => set((state) => ({ voiceEnabled: !state.voiceEnabled })),

      setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)) }),

      completeOnboarding: () => set({ onboarded: true }),

      setLanguage: (language) => set({ language }),
      setStickerBookTheme: (stickerBookTheme) => set({ stickerBookTheme, stickerThemeChosen: true }),
      resetSettings: () => set(initialState),
    }),
    {
      name: profileKey('settings'),
      version: 1,
      partialize: (state) => ({ sfxEnabled: state.sfxEnabled, voiceEnabled: state.voiceEnabled, autoRead: state.autoRead, volume: state.volume, onboarded: state.onboarded, language: state.language, stickerBookTheme: state.stickerBookTheme, stickerThemeChosen: state.stickerThemeChosen }) as SettingsState,
      merge: (saved, current) => {
        const value = saved as Partial<SettingsState> | undefined;
        return { ...current,
          sfxEnabled: typeof value?.sfxEnabled === 'boolean' ? value.sfxEnabled : current.sfxEnabled,
          autoRead: value?.autoRead === true,
          voiceEnabled: typeof value?.voiceEnabled === 'boolean' ? value.voiceEnabled : current.voiceEnabled,
          volume: typeof value?.volume === 'number' ? Math.max(0, Math.min(1, value.volume)) : current.volume,
          onboarded: value?.onboarded === true,
          language: value?.language === 'en' ? 'en' : 'ko',
          stickerBookTheme: value?.stickerBookTheme === 'girl' ? 'girl' : 'boy',
          stickerThemeChosen: value?.stickerThemeChosen === true,
        };
      },
    },
  ) as unknown as StateCreator<SettingsState, [], []>,
);
