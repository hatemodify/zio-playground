import { useCallback, useEffect, useRef, useState } from 'react';
import { ArcadeArt, Hearts, PlayKeys } from '@/components/games/Arcade';
import { useSettingsStore } from '@/stores/settings-store';
import { AdventureFrame, AdventureIntro, type Difficulty } from '@/components/games/AdventureFrame';
import { recommendedDifficulty, useGameLogic } from '@/hooks/use-game-logic';
import RewardCelebration from '@/components/features/RewardCelebration';

interface FallingObject {
  id: number;
  lane: number;
  y: number;
  kind: 'star' | 'meteor';
}
function flight() {
  return {
    objects: [
      { id: 1, lane: 1, y: 36, kind: 'star' },
      { id: 2, lane: 0, y: 13, kind: 'star' },
    ] as FallingObject[],
    elapsed: 0,
    spawn: 0,
    hearts: 3,
    safeUntil: 0,
    id: 2,
  };
}
const laneCenter = (lane: number) => `${((lane + 0.5) * 100) / 3}%`;

export default function RocketRideGamePage() {
  const en = useSettingsStore((s) => s.language === 'en');
  const [difficulty, setDifficulty] = useState<Difficulty>(() => recommendedDifficulty('rocket-ride'));
  const [lane, setLane] = useState(1);
  const laneRef = useRef(1);
  const [objects, setObjects] = useState<FallingObject[]>([]);
  const [remaining, setRemaining] = useState(30);
  const [hearts, setHearts] = useState(3);
  const [paused, setPaused] = useState(false);
  const [showReward, setShowReward] = useState(true);
  const [hit, setHit] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  const [feedback, setFeedback] = useState<FallingObject | null>(null);
  const world = useRef<ReturnType<typeof flight> | null>(null);
  const { state, score, start, finish, addScore, wrongAnswer, reset, calculateStars, earnedStickers } =
    useGameLogic({ difficulty, gameId: 'rocket-ride', category: 'play' });
  const move = useCallback((next: number) => {
    laneRef.current = Math.max(0, Math.min(2, next));
    setLane(laneRef.current);
  }, []);
  function begin() {
    world.current = flight();
    setFeedback(null);
    move(1);
    setObjects(world.current.objects);
    setRemaining(30);
    setHearts(3);
    setPaused(false);
    setHit(false);
    setShowReward(true);
    start(12);
  }
  useEffect(() => {
    if (state === 'playing' && !paused) {
      fieldRef.current?.focus({ preventScroll: true });
      fieldRef.current?.closest('main')?.scrollTo(0, 0);
    }
  }, [state, paused]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  useEffect(() => {
    const current = world.current;
    if (state !== 'playing' || paused || !current) return;
    let last = 0;
    let animation = 0;
    const speed = difficulty === 'easy' ? 23 : difficulty === 'normal' ? 30 : 39;
    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      current.elapsed += dt;
      current.spawn += dt;
      if (current.spawn >= 0.85) {
        current.spawn = 0;
        current.objects.push({
          id: ++current.id,
          lane: Math.floor(Math.random() * 3),
          y: -10,
          kind: current.id % (difficulty === 'easy' ? 4 : 3) === 0 ? 'meteor' : 'star',
        });
      }
      current.objects = current.objects.filter((object) => {
        object.y += dt * speed;
        if (object.y >= 73 && object.y <= 91 && object.lane === laneRef.current) {
          if (object.kind === 'star') {
            addScore();
            setFeedback(object);
          } else if (current.elapsed >= current.safeUntil) {
            setFeedback(object);
            current.hearts -= 1;
            current.safeUntil = current.elapsed + 1.4;
            wrongAnswer();
          }
          return false;
        }
        return object.y < 112;
      });
      setObjects([...current.objects]);
      setRemaining(Math.max(0, Math.ceil(30 - current.elapsed)));
      setHearts(current.hearts);
      setHit(current.elapsed < current.safeUntil);
      if (current.elapsed >= 30 || current.hearts <= 0) {
        finish();
        return;
      }
      animation = requestAnimationFrame(frame);
    };
    animation = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animation);
  }, [state, paused, difficulty, addScore, wrongAnswer, finish]);

  return (
    <AdventureFrame title="반짝 우주 비행" subtitle="우주선을 움직여 별을 모으고 운석을 피해요">
      {state === 'ready' ? (
        <AdventureIntro
          title="출발, 꼬마 우주선!"
          difficulty={difficulty}
          onDifficulty={setDifficulty}
          onStart={begin}
          instructions={[
            '비행 길을 누르거나 방향키로 움직여요.',
            '반짝이는 별을 모으고 갈색 운석을 피해요.',
            '하트 3개로 30초 동안 신나게 비행해요.',
          ]}
        />
      ) : state === 'success' || state === 'reward' ? (
        <section className="adventure-intro text-center">
          <div className="mx-auto w-24">
            <ArcadeArt name="ship" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold">별 {score}개를 모았어요!</h2>
          <p className="my-3 text-slate-600">
            {hearts === 0 ? '잠깐 쉬고 다시 떠나 볼까요?' : '멋진 우주 여행이었어요!'}
          </p>
          <button className="adventure-primary" onClick={reset}>
            다시 비행하기
          </button>
          <RewardCelebration
            type="game_complete"
            stars={calculateStars(score)}
            newStickers={earnedStickers}
            open={state === 'reward' && showReward}
            onDismiss={() => setShowReward(false)}
          />
        </section>
      ) : (
        <section
          className="arcade-console flight-console"
          onKeyDown={(event) => {
            if (!paused && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault();
              move(laneRef.current + (event.key === 'ArrowLeft' ? -1 : 1));
            }
          }}
        >
          <div className="arcade-hud">
            <span className="arcade-score">
              <ArcadeArt name="sunstar" />
              {en ? `${score} stars` : `별 ${score}개`}
            </span>
            <Hearts count={hearts} />
            <span className={remaining <= 5 ? 'text-rose-600' : 'text-teal-800'}>
              {remaining}
              {en ? 's' : '초'}
            </span>
            <button className="arcade-small" onClick={() => setPaused(!paused)}>
              {paused ? '계속하기' : '잠깐 쉬기'}
            </button>
          </div>
          <div
            ref={fieldRef}
            tabIndex={0}
            role="application"
            aria-label="우주 비행장. 좌우 방향키로 이동"
            className="rocket-field"
            data-paused={paused}
          >
            {[0, 1, 2].map((column) => (
              <button
                key={column}
                className="flight-lane"
                disabled={paused}
                aria-label={en ? `Fly in lane ${column + 1}` : `${column + 1}번 비행 길로 이동`}
                aria-pressed={lane === column}
                onClick={() => move(column)}
              />
            ))}
            {objects.map((object) => (
              <div
                key={object.id}
                className={`flight-object flight-${object.kind}`}
                style={{ left: laneCenter(object.lane), top: `${object.y}%` }}
              >
                <ArcadeArt name={object.kind === 'star' ? 'sunstar' : 'meteor'} />
              </div>
            ))}
            <div className="flight-ship" data-hit={hit} style={{ left: laneCenter(lane) }}>
              <ArcadeArt name="ship" label="내 우주선" />
            </div>
            {feedback && (
              <span
                key={feedback.id}
                className="flight-points"
                style={{ left: laneCenter(feedback.lane) }}
                onAnimationEnd={() => setFeedback(null)}
              >
                {feedback.kind === 'star' ? '+1' : '−1 ♥'}
              </span>
            )}
            {paused && (
              <div className="arcade-overlay">
                <button className="adventure-primary" onClick={() => setPaused(false)}>
                  계속 비행하기
                </button>
              </div>
            )}
          </div>
          <PlayKeys
            actions={[
              {
                label: en ? '← Left' : '← 왼쪽',
                disabled: paused || lane === 0,
                run: () => move(laneRef.current - 1),
              },
              {
                label: en ? 'Right →' : '오른쪽 →',
                disabled: paused || lane === 2,
                run: () => move(laneRef.current + 1),
              },
            ]}
          />
        </section>
      )}
    </AdventureFrame>
  );
}
