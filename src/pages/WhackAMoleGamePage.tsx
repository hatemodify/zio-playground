import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArcadeArt, Hearts } from '@/components/games/Arcade';
import { AdventureFrame } from '@/components/games/AdventureFrame';
import Button from '@/components/ui/Button';
import { RewardCelebration } from '@/components/features';
import ConfettiShower from '@/components/features/ConfettiShower';
import { useSound } from '@/hooks/use-sound';
import { useGameLogic } from '@/hooks/use-game-logic';
import { useSettingsStore } from '@/stores/settings-store';


const DRIVERS = ['mole-berry', 'mole-blue', 'mole-honey'];
const HOLE_COUNT = 9;
const MAX_LIVES = 3;
const STAGES = [
  { name: '연습 마당', englishName: 'Practice Yard', goal: 4, seconds: 20, spawnMin: 750, spawnRange: 450, visibleMs: 2100, bombChance: 0.1 },
  { name: '빠른 마당', englishName: 'Speed Yard', goal: 6, seconds: 20, spawnMin: 560, spawnRange: 330, visibleMs: 1800, bombChance: 0.16 },
  { name: '챔피언 마당', englishName: 'Champion Yard', goal: 8, seconds: 20, spawnMin: 420, spawnRange: 230, visibleMs: 1500, bombChance: 0.22 },
] as const;
const TOTAL_GOAL = STAGES.reduce((total, stage) => total + stage.goal, 0);

interface Mole { id: number; holeIndex: number; art: string; isBomb: boolean }
interface Feedback { id: number; holeIndex: number; type: 'hit' | 'bomb' }
type Phase = 'playing' | 'stage-clear' | 'game-over' | 'complete';

export default function WhackAMoleGamePage() {
  const navigate = useNavigate();
  const language = useSettingsStore((state) => state.language);
  const { state: gameState, start, addScore, wrongAnswer, finish, score, calculateStars, earnedStickers } = useGameLogic({ gameId: 'whack-a-mole', category: 'play' });
  const { play } = useSound();
  const reducedMotion = useReducedMotion();
  const [stageIndex, setStageIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('playing');
  const [timeLeft, setTimeLeft] = useState<number>(STAGES[0].seconds);
  const [lives, setLives] = useState(MAX_LIVES);
  const [stageHits, setStageHits] = useState(0);
  const [activeMoles, setActiveMoles] = useState<Mole[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [failureReason, setFailureReason] = useState<'time' | 'lives'>('time');
  const [showReward, setShowReward] = useState(true);
  const deadline = useRef(0);
  const [paused, setPaused] = useState(false);
  const remainingMs = useRef(0);
  const moleId = useRef(0);
  const hitIds = useRef(new Set<number>());
  const livesRef = useRef(MAX_LIVES);
  const stageHitsRef = useRef(0);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gameOverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stage = STAGES[stageIndex];
  const canPlay = gameState === 'playing' && phase === 'playing' && lives > 0 && !paused;
  const copy = (ko: string, en: string) => language === 'en' ? en : ko;

  const startGame = useCallback(() => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    if (gameOverTimer.current) clearTimeout(gameOverTimer.current);
    moleId.current = 0;
    hitIds.current.clear();
    livesRef.current = MAX_LIVES;
    stageHitsRef.current = 0;
    deadline.current = Date.now() + STAGES[0].seconds * 1000;
    setPaused(false);
    setStageIndex(0);
    setPhase('playing');
    setTimeLeft(STAGES[0].seconds);
    setLives(MAX_LIVES);
    setStageHits(0);
    setActiveMoles([]);
    setFeedback(null);
    setShowReward(true);
    start(TOTAL_GOAL);
  }, [start]);

  useEffect(() => {
    startGame();
    return () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
      if (gameOverTimer.current) clearTimeout(gameOverTimer.current);
    };
  }, [startGame]);

  useEffect(() => {
    if (!canPlay) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0 && livesRef.current > 0 && stageHitsRef.current < stage.goal) {
        setFailureReason('time');
        setPhase('game-over');
        setActiveMoles([]);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [canPlay, stage]);

  useEffect(() => {
    if (!canPlay) return;
    let live = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const schedule = (callback: () => void, delay: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (live) callback();
      }, delay);
      timers.add(timer);
    };
    const spawn = () => {
      const id = ++moleId.current;
      const holeIndex = Math.floor(Math.random() * HOLE_COUNT);
      const isBomb = Math.random() < stage.bombChance;
      const art = isBomb ? 'bomb' : DRIVERS[Math.floor(Math.random() * DRIVERS.length)];
      setActiveMoles((current) => [...current.filter((mole) => mole.holeIndex !== holeIndex), { id, holeIndex, art, isBomb }]);
      schedule(() => setActiveMoles((current) => current.filter((mole) => mole.id !== id)), stage.visibleMs);
      schedule(spawn, stage.spawnMin + Math.random() * stage.spawnRange);
    };
    schedule(spawn, 350);
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
  }, [canPlay, stage]);

  const pause = useCallback(() => {
    if (!canPlay) return;
    remainingMs.current = Math.max(0, deadline.current - Date.now());
    setPaused(true);
    setActiveMoles([]);
  }, [canPlay]);

  useEffect(() => {
    const hide = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [pause]);

  function resume() {
    deadline.current = Date.now() + remainingMs.current;
    setPaused(false);
  }

  const handleWhack = (mole: Mole) => {
    if (!canPlay || livesRef.current <= 0 || hitIds.current.has(mole.id)) return;
    hitIds.current.add(mole.id);
    setActiveMoles((current) => current.filter((item) => item.id !== mole.id));
    setFeedback({ id: mole.id, holeIndex: mole.holeIndex, type: mole.isBomb ? 'bomb' : 'hit' });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback((current) => current?.id === mole.id ? null : current), 700);

    if (mole.isBomb) {
      wrongAnswer();
      const nextLives = livesRef.current - 1;
      livesRef.current = nextLives;
      setLives(nextLives);
      if (nextLives === 0) {
        setFailureReason('lives');
        gameOverTimer.current = setTimeout(() => {
          setPhase('game-over');
          setActiveMoles([]);
        }, 750);
      }
      return;
    }

    play('balloon_pop');
    addScore(1);
    const nextHits = stageHitsRef.current + 1;
    stageHitsRef.current = nextHits;
    setStageHits(nextHits);
    if (nextHits < stage.goal) return;

    setActiveMoles([]);
    if (stageIndex === STAGES.length - 1) {
      setPhase('complete');
      finish();
    } else {
      setPhase('stage-clear');
      play('confetti');
    }
  };

  const nextStage = () => {
    if (phase !== 'stage-clear') return;
    const nextIndex = stageIndex + 1;
    deadline.current = Date.now() + STAGES[nextIndex].seconds * 1000;
    hitIds.current.clear();
    stageHitsRef.current = 0;
    setStageIndex(nextIndex);
    setStageHits(0);
    setTimeLeft(STAGES[nextIndex].seconds);
    setActiveMoles([]);
    setFeedback(null);
    setPhase('playing');
  };

  if (phase === 'game-over') return <section className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center gap-5 px-5 text-center">
    <div className="w-32"><ArcadeArt name="mole-blue" /></div>
    <h2 className="text-3xl font-extrabold text-amber-950">{copy('한 번 더 도전해요!', 'Try again!')}</h2>
    <p className="text-base font-bold text-amber-800">{failureReason === 'lives' ? copy('폭탄에 하트를 모두 잃었어요.', 'The bombs took all your hearts.') : copy('시간이 끝났어요. 두더지를 더 잡아 봐요!', 'Time is up. Try catching more moles!')}</p>
    <div className="flex gap-3"><Button variant="primary" size="lg" onClick={startGame}>{copy('다시 하기', 'Play again')}</Button><Button variant="secondary" size="lg" onClick={() => navigate('/games')}>{copy('게임 목록', 'Games')}</Button></div>
  </section>;

  if (gameState === 'success' || gameState === 'reward') return <section className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center gap-5 px-5 text-center">
    <RewardCelebration type="game_complete" stars={calculateStars(score)} newStickers={earnedStickers} open={gameState === 'reward' && showReward} onDismiss={() => setShowReward(false)} />
    <img width="116" alt="" src="/assets/toys/fluent/trophy.png" />
    <h2 className="text-3xl font-extrabold text-amber-950">{copy('3단계 모두 성공!', 'All 3 stages cleared!')}</h2>
    <p className="text-lg font-bold text-amber-800">{copy(`${score}마리 잡았어요!`, `You caught ${score} moles!`)}</p>
    <div className="flex gap-3"><Button variant="primary" size="lg" onClick={startGame}>{copy('다시 하기', 'Play again')}</Button><Button variant="secondary" size="lg" onClick={() => navigate('/games')}>{copy('게임 목록', 'Games')}</Button></div>
  </section>;

  return <AdventureFrame title={copy('두더지 잡기', 'Whack-a-Mole')}
    subtitle={copy('자동차를 탄 두더지를 톡! 폭탄은 피하세요.', 'Tap the mole drivers and avoid bombs.')}>
    <section className="arcade-console mole-console">
      <div className="arcade-hud">
        <b className="arcade-stage">{copy(`${stageIndex + 1}단계 · ${stage.name}`, `Stage ${stageIndex + 1} · ${stage.englishName}`)}</b>
        <span>{score}{copy('점', ' pts')}</span>
        <Hearts count={lives} label={copy(`라이프 ${lives}개`, `${lives} lives`)} />
        <span className={timeLeft <= 5 ? 'text-rose-600' : 'text-teal-800'}>{timeLeft}{copy('초', 's')}</span>
        <button className="arcade-small" onClick={pause} disabled={!canPlay}>{copy('잠깐 쉬기','Pause')}</button>
      </div>
      <div className="mole-goal">
        <ArcadeArt name={DRIVERS[stageIndex]} />
        <span>{stageHits} / {stage.goal}</span>
        <progress aria-label={copy('단계 목표', 'Stage goal')} aria-valuenow={stageHits} aria-valuemin={0} aria-valuemax={stage.goal}
          value={stageHits} max={stage.goal} />
      </div>
      <div className="pop-meadow" aria-label={copy('두더지 잡기 게임판', 'Whack-a-Mole board')}>
        <div className="mole-grid">
          {Array.from({ length: HOLE_COUNT }, (_, index) => {
            const mole = activeMoles.find(item => item.holeIndex === index);
            const effect = feedback?.holeIndex === index ? feedback : null;
            return <button type="button" key={index} className="mole-hole"
              aria-label={copy(`구멍 ${index + 1}`, `Hole ${index + 1}`)}
              aria-description={mole ? mole.isBomb ? copy('폭탄', 'Bomb') : copy('두더지', 'Mole') : undefined}
              data-kind={mole ? mole.isBomb ? 'bomb' : 'vehicle' : 'empty'} data-feedback={effect?.type}
              disabled={!canPlay || !mole} onClick={() => mole && handleWhack(mole)}>
              <AnimatePresence>
                {mole && <motion.span key={mole.id} className="mole-driver"
                  initial={reducedMotion ? false : { y: '65%', scale: .48, opacity: 0 }}
                  animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ opacity: 0, scale: .7 }}
                  transition={{ type: 'spring', stiffness: 475, damping: 23 }}>
                  <ArcadeArt name={mole.art} />
                </motion.span>}
              </AnimatePresence>
              {effect && <motion.span className="mole-points" key={effect.id}
                initial={reducedMotion ? false : { scale: .55, y: 10 }}
                animate={{ scale: 1, y: reducedMotion ? 0 : -18 }} transition={{ duration: .26 }}>
                {effect.type === 'hit' ? '+1' : '-1 ♥'}
              </motion.span>}
            </button>;
          })}
        </div>
        {paused && <div className="arcade-overlay"><button className="adventure-primary" onClick={resume}>{copy('계속하기', 'Resume')}</button></div>}
        {phase === 'stage-clear' && <div className="arcade-overlay" role="dialog" aria-label={copy('단계 성공', 'Stage cleared')}>
          <ConfettiShower />
          <div className="relative mx-auto w-20"><ArcadeArt name={DRIVERS[stageIndex + 1]} /></div>
          <h3 className="relative">{copy(`${stageIndex + 1}단계 성공!`, `Stage ${stageIndex + 1} cleared!`)}</h3>
          <p className="relative font-bold">{copy('다음에는 두더지가 더 빨리 나와요.', 'The moles pop up faster next time.')}</p>
          <Button variant="primary" size="lg" className="relative" onClick={nextStage}>{copy('다음 단계', 'Next stage')}</Button>
        </div>}
      </div>
      <div className="mole-legend">
        <ArcadeArt name="mole-blue" />{copy('톡톡 잡아요', 'Tap the moles')}
        <ArcadeArt name="bomb" />{copy('누르지 않아요', 'Avoid bombs')}
      </div>
    </section>
  </AdventureFrame>;
}
