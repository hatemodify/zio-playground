import { useCallback, useEffect, useRef } from 'react';
import { soundManager } from '@/lib/sound-manager';
import { useSettingsStore } from '@/stores/settings-store';
import { voiceClipUrl } from '@/data/voice-lines';

interface UseVoiceReturn {
  /** Whether the parent has voice turned on in settings. */
  enabled: boolean;
  /** Plays a clip by its voice id (see `voiceId` in data/voice-lines), or several in a row. Resolves true once audible. */
  speak: (id: string | string[]) => Promise<boolean>;
  /** Warms the cache for clips the page is about to need. */
  preload: (ids: string[]) => void;
  stop: () => void;
}

/**
 * Pre-recorded voice lines, gated by the `voiceEnabled` setting. Clips go
 * through the shared AudioContext, so they only become audible after the
 * app's first tap has unlocked it — pages that speak on open should still
 * offer a speaker button for the very first screen.
 */
export function useVoice({ always = false }: { always?: boolean } = {}): UseVoiceReturn {
  const setting = useSettingsStore((s) => s.voiceEnabled);
  // Listening games are nothing without their clips, so they play regardless of the setting.
  const enabled = always || setting;
  const volume = useSettingsStore((s) => s.volume);

  useEffect(() => {
    soundManager.setVolume(volume);
  }, [volume]);

  const speak = useCallback(async (id: string | string[]) => {
    if (!enabled) return false;
    return soundManager.playClips((Array.isArray(id) ? id : [id]).map(voiceClipUrl));
  }, [enabled]);

  const preload = useCallback((ids: string[]) => {
    if (!enabled) return;
    for (const id of ids) soundManager.preloadClip(voiceClipUrl(id));
  }, [enabled]);

  const stop = useCallback(() => soundManager.stopVoice(), []);

  return { enabled, speak, preload, stop };
}

/** One automatic reading per lesson or question, opt-in for each child. */
export function useAutoVoice(clip?: string | string[], onFailure?: () => void) {
  const autoRead = useSettingsStore(s => s.autoRead);
  const { enabled, speak, stop } = useVoice();
  const onError = useRef(onFailure);
  onError.current = onFailure;
  const key = Array.isArray(clip) ? clip.join(' ') : clip;
  useEffect(() => {
    if (!key) return;
    let active = true;
    if (autoRead && enabled) {
      void speak(key.split(' ')).then(ok => {
        if (active && !ok) onError.current?.();
      });
    }
    return () => { active = false; stop(); };
  }, [autoRead, enabled, key, speak, stop]);
}
