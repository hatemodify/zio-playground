import { canResume } from '@/hooks/use-checkpoint';
import { Link } from 'react-router-dom';
import { dueQuestions, useJourney } from '@/stores/journey-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useProgressStore } from '@/stores/progress-store';
import { useGamificationStore } from '@/stores/gamification-store';
import { GAME_CONFIGS } from '@/data/game-configs';
import { dailyCourse, lessons, hats } from '@/lib/journey';
import { localDate } from '@/lib/local-date';
import Picture from '@/components/games/Picture';

export function Companion() {
  const { friend, hat } = useJourney();
  return (
    <span className="relative inline-block" data-testid="companion">
      <Picture id={friend} className="h-20 w-20" />
      <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-4xl">{hats[hat]}</span>
    </span>
  );
}

export default function JourneyCard() {
  const en = useSettingsStore((s) => s.language === 'en');
  const { days, misses: allQuestions, lesson, game } = useJourney();
  const misses = dueQuestions(allQuestions);
  const items = useProgressStore((s) => s.items);
  const records = useGamificationStore((s) => s.gameRecords);
  const recent = lessons.find((l) => l.id === lesson);
  const recentGame = GAME_CONFIGS.find((g) => g.id === game);
  const resume = recentGame && canResume(recentGame.id);
  const today = days[localDate()] ?? [];
  const course = dailyCourse(items, records, today);
  const nextGame = GAME_CONFIGS.find((g) => g.id === course.game);
  const label =
    today.length === 0
      ? course.first.character
      : today.length === 1
        ? course.second.character
        : nextGame?.name;
  return (
    <section className="journey flex flex-col gap-3">
      <div className="trail-banner">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-3 font-extrabold">
            <h2>{en ? "Today's trail" : '오늘의 코스'}</h2>
            <span>{course.done}/3</span>
          </div>
          <div className="flex max-w-52 gap-1.5" aria-hidden="true">
            {[today.length > 0, today.length > 1, course.played].map((ok, i) => (
              <span key={i} className={'h-2 flex-1 rounded-full ' + (ok ? 'bg-teal-600' : 'bg-white')} />
            ))}
          </div>
          <p className="text-xs">
            {en ? 'Trace two items and play one game.' : '두 가지를 쓰고 게임 한 판을 해요.'}
          </p>
          <Link className="trail-start" to={course.next + (today.length < 2 ? '?course=1' : '')}>
            {course.done === 3 ? (
              en ? (
                'All done! See map'
              ) : (
                '완주했어요! 지도 보기'
              )
            ) : (
              <>
                {en ? 'Go' : '시작'} · <span data-i18n-ignore={today.length < 2 || undefined}>{label}</span>
              </>
            )}{' '}
            →
          </Link>
        </div>
        <Link to="/journey" className="flex shrink-0 flex-col items-center gap-1 pt-3 font-bold">
          <Companion />
          {en ? 'World map' : '모험 지도'}
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {recent && (
          <Link className="trail-pill" to={recent.path}>
            {en ? 'Last lesson' : '이어서 쓰기'} · <span data-i18n-ignore>{recent.character}</span>
          </Link>
        )}
        {recentGame && (
          <Link className="trail-pill" to={'/games/' + recentGame.id + (resume ? '?resume=1' : '')}>
            {resume || ['block-pop', 'animal-playground'].includes(recentGame.id)
              ? en
                ? 'Continue'
                : '이어서 놀기'
              : en
                ? 'Last game'
                : '최근 놀이'}{' '}
            · <span>{recentGame.name}</span>
          </Link>
        )}
        {misses.length > 0 && (
          <Link className="trail-pill" to="/practice">
            ↻ {en ? 'Practice' : '다시 풀기'} · {misses.length}
          </Link>
        )}
        <Link className="trail-pill" to="/gallery">
          🎨 {en ? 'My gallery' : '내 작품함'}
        </Link>
      </div>
    </section>
  );
}
