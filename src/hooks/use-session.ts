import { useJourney } from '@/stores/journey-store';
import { GAME_CONFIGS } from '@/data/game-configs';
import { localDate } from '@/lib/local-date';
import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSettingsStore } from '@/stores/settings-store';
import { useGamificationStore } from '@/stores/gamification-store';

interface SessionResult {
  bonusStars: number;
  newStreak: number;
  isNewDay: boolean;
}

export function useSession(): SessionResult {
  const navigate = useNavigate();
  const location = useLocation();
  const onboarded = useSettingsStore((s) => s.onboarded);
  const checkAndClaimDailyBonus = useGamificationStore((s) => s.checkAndClaimDailyBonus);
  const lastLoginDate = useGamificationStore((s) => s.lastLoginDate);
  const streak = useGamificationStore((s) => s.streak);

  const dailyResult = useRef<{ bonusStars: number; newStreak: number; isNewDay: boolean }>({
    bonusStars: 0,
    newStreak: 0,
    isNewDay: false,
  });

  // Redirect to onboarding if not completed
  useEffect(() => {
    if (!onboarded && location.pathname !== '/onboarding') {
      navigate('/onboarding', { replace: true, state: { from: location.pathname + location.search } });
    }
  }, [onboarded, location.pathname, location.search, navigate]);

  useEffect(() => {
    const game = GAME_CONFIGS.find(g => location.pathname === '/games/' + g.id);
    if (onboarded && game) useJourney.getState().visit('game', game.id);
  }, [location.pathname, onboarded]);

  // Check daily login bonus
  useEffect(() => {
    if (!onboarded) return;

    const today = localDate();
    if (lastLoginDate !== today) {
      const result = checkAndClaimDailyBonus();
      dailyResult.current = {
        bonusStars: result.bonusStars,
        newStreak: result.newStreak,
        isNewDay: true,
      };
    } else {
      dailyResult.current = {
        bonusStars: 0,
        newStreak: streak,
        isNewDay: false,
      };
    }
  }, [onboarded, lastLoginDate, streak, checkAndClaimDailyBonus]);

  // Reconcile milestones for existing saved progress, including a same-day upgrade.
  useEffect(() => {
    if (onboarded) useGamificationStore.getState().checkAndGrantStickers();
  }, [onboarded]);

  return dailyResult.current;
}
