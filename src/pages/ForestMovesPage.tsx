import { useCheckpoint } from '@/hooks/use-checkpoint';
import { useEffect, useRef, useState } from 'react';
import { AdventureFrame, AdventureIntro, RoundProgress } from '@/components/games/AdventureFrame';
import { recommendedDifficulty, useGameLogic } from '@/hooks/use-game-logic';
import { usePoseInput } from '@/hooks/use-pose-input';
import { useSettingsStore } from '@/stores/settings-store';
import { RewardCelebration } from '@/components/features';
import Picture from '@/components/games/Picture';
import { shuffled } from '@/data/picture-content';
import type { PoseAction } from '@/motion/poseClassifier';

const cues = {
  LEFT: ['←', '왼쪽으로', 'Step left', 'fox'],
  RIGHT: ['→', '오른쪽으로', 'Step right', 'koala'],
  CROUCH: ['↓', '살짝 앉기', 'Crouch', 'duck'],
  JUMP: ['↑', '제자리 점프', 'Jump', 'rabbit'],
} as const;
const feedback = {
  idle: ['화면의 화살표를 눌러도 돼요.', 'You can tap the arrows.'],
  loading: ['카메라 준비 중…', 'Getting ready…'],
  center: ['가운데 서서 전신을 보여 주세요.', 'Stand still in the middle with your full body in view.'],
  ready: ['친구를 따라 움직여요!', 'Follow your friend!'],
  return: ['가운데로 돌아와요.', 'Return to the center.'],
  failed: ['카메라를 쓸 수 없어요. 화살표로 놀아요.', 'Camera unavailable. Use the arrows.'],
};
type Move = keyof typeof cues;
export default function ForestMovesPage() {
  const en = useSettingsStore((s) => s.language === 'en');
  const [difficulty, setDifficulty] = useState(() => recommendedDifficulty('forest-moves'));
  const game = useGameLogic({ gameId: 'forest-moves', category: 'play', difficulty });
  const [steps, setSteps] = useState<Move[]>([]);
  const [index, setIndex] = useState(0);
  const [miss, setMiss] = useState(false);
  const [reward, setReward] = useState(true);
  const [matched, setMatched] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const moves = (Object.keys(cues) as Move[]).slice(
    0,
    difficulty === 'easy' ? 2 : difficulty === 'normal' ? 3 : 4,
  );
  const camera = usePoseInput(move);
  useEffect(() => () => clearTimeout(timer.current), []);
  useCheckpoint(
    game,
    { difficulty, steps, index, miss },
    (saved) => {
      setDifficulty(saved.difficulty);
      setSteps(saved.steps);
      setIndex(saved.index);
      setMiss(saved.miss);
    },
    !matched,
  );

  function start() {
    const round = [...shuffled(moves), ...shuffled(moves)];
    setSteps(round);
    setIndex(0);
    setMiss(false);
    setReward(true);
    setMatched(false);
    game.start(round.length);
  }
  function move(action: PoseAction) {
    if (game.state !== 'playing' || matched || action === 'NONE') return;
    if (action !== steps[index]) {
      setMiss(true);
      game.wrongAnswer();
      return;
    }
    if (!miss) game.addScore();
    setMatched(true);
    if (index === steps.length - 1) {
      camera.setEnabled(false);
      game.finish();
      return;
    }
    timer.current = window.setTimeout(() => {
      setMatched(false);
      setMiss(false);
      setIndex(index + 1);
    }, 500);
  }
  const cue = cues[steps[index]];
  return (
    <AdventureFrame
      title={en ? 'Forest moves' : '숲속 몸짓 놀이'}
      subtitle={en ? 'Move with your friends at your own pace.' : '천천히 동물 친구의 동작을 따라 해요.'}
    >
      {game.state === 'ready' ? (
        <AdventureIntro
          title={en ? 'Follow the arrow' : '화살표를 따라 해요!'}
          difficulty={difficulty}
          onDifficulty={setDifficulty}
          onStart={start}
          instructions={
            en
              ? [
                  'Tap the matching arrow or enable the camera.',
                  'Stand in the middle with plenty of space.',
                  'Return to the middle after each move.',
                ]
              : [
                  '화살표를 누르거나 카메라를 켜요.',
                  '보호자와 주변을 비우고 가운데 서요.',
                  '동작을 한 번 하면 가운데로 돌아와요.',
                ]
          }
        >
          <p className="mt-3 text-center text-xl">{moves.map((m) => cues[m][0]).join('　')}</p>
        </AdventureIntro>
      ) : game.state === 'playing' && cue ? (
        <>
          <RoundProgress round={index + 1} total={steps.length} />
          <section className="journey picnic-board">
            <div className="relative mx-auto flex h-44 max-w-xl items-end justify-center">
              <video
                ref={camera.video}
                autoPlay
                playsInline
                muted
                className={
                  camera.enabled
                    ? 'absolute left-0 top-0 h-20 w-24 -scale-x-100 rounded-2xl object-cover'
                    : 'hidden'
                }
              />
              <div aria-live="polite" key={index} className={'move-friend move-' + steps[index]}>
                <span className="block text-6xl font-black">{matched ? '✓' : cue[0]}</span>
                <Picture id={cue[3]} className="h-24 w-24" />
              </div>
            </div>
            <h2 className="mt-2" data-testid="move-prompt">
              {matched ? (en ? 'Great!' : '잘했어요!') : cue[en ? 2 : 1]}
            </h2>
            <p className="my-2 min-h-6" role="status">
              {miss && !matched
                ? en
                  ? 'Try that arrow again.'
                  : '화살표를 다시 봐요!'
                : feedback[camera.status][en ? 1 : 0]}
            </p>
            <div className="flex justify-center gap-2">
              {moves.map((m) => (
                <button
                  key={m}
                  className="picture-choice min-h-16 flex-1 text-4xl"
                  disabled={matched}
                  aria-label={cues[m][en ? 2 : 1]}
                  onClick={() => move(m)}
                >
                  {cues[m][0]}
                </button>
              ))}
            </div>
          </section>
          <div className="text-center">
            <button className="adventure-secondary" onClick={() => camera.setEnabled(!camera.enabled)}>
              {camera.enabled ? (en ? 'Stop camera' : '카메라 끄기') : en ? 'Start camera' : '카메라 켜기'}
            </button>
            <p className="mt-2 text-sm">
              {en
                ? 'Optional. Video stays on this device and is not recorded.'
                : '선택 사항이에요. 영상은 이 기기에서만 처리하고 저장하지 않아요.'}
            </p>
          </div>
        </>
      ) : (
        <section className="adventure-intro text-center">
          <Picture id="trophy" />
          <h2 className="my-4 text-2xl font-black">{en ? 'All moves complete!' : '모든 동작을 해냈어요!'}</h2>
          <button className="adventure-primary" onClick={game.reset}>
            {en ? 'Play again' : '다시 놀기'}
          </button>
          <RewardCelebration
            type="game_complete"
            stars={game.calculateStars(game.score)}
            newStickers={game.earnedStickers}
            open={game.state === 'reward' && reward}
            onDismiss={() => setReward(false)}
          />
        </section>
      )}
    </AdventureFrame>
  );
}
