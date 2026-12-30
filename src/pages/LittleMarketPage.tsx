import { useCheckpoint } from '@/hooks/use-checkpoint';
import { useState } from 'react';
import Picture from '@/components/games/Picture';
import {
  AdventureFrame,
  AdventureIntro,
  RoundProgress,
  type Difficulty,
} from '@/components/games/AdventureFrame';
import { recommendedDifficulty, useGameLogic } from '@/hooks/use-game-logic';
import RewardCelebration from '@/components/features/RewardCelebration';
import { mathCard } from '@/lib/practice';
import { FOODS, shuffled } from '@/data/picture-content';
import { getGameConfig } from '@/data/game-configs';

const id = 'little-market';
const config = getGameConfig(id)!;

function orders(difficulty: Difficulty) {
  const count = config.difficulties[difficulty].questionCount!;
  const foods = shuffled(FOODS);
  return Array.from({ length: count }, (_, i) => {
    const food = foods[i % foods.length];
    const left = difficulty === 'easy' ? 1 + (i % 5) : 2 + (i % 4);
    const right = difficulty === 'hard' ? 1 + (i % 5) : difficulty === 'normal' ? 1 + (i % 3) : 0;
    return {
      picture: food.id,
      name: food.name,
      left,
      right,
      answer: String(left + right),
      explanation: right
        ? `${left}개와 ${right}개를 합치면 ${left + right}개예요. ${left} + ${right} = ${left + right}`
        : `${food.name}를 하나씩 세면 ${left}개예요!`,
    };
  });
}

export default function LittleMarketPage() {
  const [difficulty, setDifficulty] = useState<Difficulty>(() => recommendedDifficulty(id));
  const [questions, setQuestions] = useState<ReturnType<typeof orders>>([]);
  const [round, setRound] = useState(0);
  const [basket, setBasket] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [correct, setCorrect] = useState(false);
  const [hadError, setHadError] = useState(false);
  const [showReward, setShowReward] = useState(true);
  const game = useGameLogic({ difficulty, gameId: id, category: 'numbers' });
  const q = questions[round];

  function clearRound() {
    setBasket(0);
    setFeedback('');
    setCorrect(false);
    setHadError(false);
  }
  useCheckpoint(
    game,
    { difficulty, questions, round, basket, feedback, correct, hadError },
    (saved) => {
      setDifficulty(saved.difficulty);
      setQuestions(saved.questions);
      setRound(saved.round);
      setBasket(saved.basket);
      setFeedback(saved.feedback);
      setCorrect(saved.correct);
      setHadError(saved.hadError);
    },
    true,
  );

  function start() {
    const next = orders(difficulty);
    setQuestions(next);
    setRound(0);
    clearRound();
    setShowReward(true);
    game.start(next.length);
  }
  function check(value: string) {
    if (correct || game.state !== 'playing') return;
    if (value === q.answer) {
      setCorrect(true);
      setFeedback(q.explanation);
      if (!hadError) game.addScore();
    } else {
      setHadError(true);
      game.wrongAnswer({
        ...mathCard(q.right ? `${q.left} + ${q.right} = ?` : '● '.repeat(q.left) + '= ?', Number(q.answer)),
        picture: q.picture,
      });
      setFeedback(
        Number(value) < Number(q.answer)
          ? '조금 더 담아 볼까요? 주문서와 하나씩 짝지어 봐요.'
          : '조금 많아요. 바구니 속 물건을 눌러 빼 보세요.',
      );
    }
  }
  function next() {
    if (!correct) return;
    if (round + 1 === questions.length) game.finish();
    else {
      setRound((value) => value + 1);
      clearRound();
    }
  }
  const finished = game.state === 'success' || game.state === 'reward';
  return (
    <AdventureFrame title={config.name} subtitle={config.description}>
      {game.state === 'ready' ? (
        <AdventureIntro
          title={config.focus!}
          instructions={config.rules}
          difficulty={difficulty}
          onDifficulty={setDifficulty}
          onStart={start}
        ></AdventureIntro>
      ) : finished ? (
        <section className="adventure-intro text-center">
          <Picture id="apple" className="h-32 w-32" />
          <h2 className="mt-4 text-2xl font-extrabold">탐험을 마쳤어요!</h2>
          <p className="mt-3">
            {questions.length}개 중 {game.score}개를 첫 시도에 해결했어요.
          </p>
          <p className="mt-2 text-sm text-slate-500">다시 생각해 본 문제도 끝까지 잘 해냈어요.</p>
          <button
            className="adventure-primary mt-6"
            onClick={() => {
              game.reset();
              clearRound();
            }}
          >
            다른 난이도로 탐험하기
          </button>
          <RewardCelebration
            type="game_complete"
            stars={game.calculateStars(game.score)}
            newStickers={game.earnedStickers}
            open={game.state === 'reward' && showReward}
            onDismiss={() => setShowReward(false)}
          />
        </section>
      ) : (
        q && (
          <>
            <RoundProgress round={round + 1} total={questions.length} />
            <div className="market-counter grid grid-cols-2 gap-2 sm:gap-4">
              <section className="market-shelf rounded-3xl p-3 text-center sm:p-5">
                <h2 className="text-base font-extrabold sm:text-lg">오늘의 주문서</h2>
                <button
                  type="button"
                  className="market-item"
                  disabled={correct || basket >= 12}
                  aria-label={q.name}
                  onClick={() => setBasket((n) => Math.min(n + 1, 12))}
                >
                  <Picture id={q.picture} label={q.name} className="h-20 w-20 sm:h-28 sm:w-28" />
                </button>
                <p className="break-keep text-lg font-extrabold sm:text-2xl">
                  {q.name} {q.left}
                  {q.right ? ` + ${q.right}` : ''}개
                </p>
                <p className="mt-2 text-sm">
                  {q.right ? '두 묶음을 합쳐 담아 주세요.' : '주문한 수만큼 담아 주세요.'}
                </p>
                <button
                  className="adventure-primary mt-5"
                  disabled={correct || basket >= 12}
                  onClick={() => setBasket((n) => n + 1)}
                >
                  한 개 담기
                </button>
              </section>
              <section className="market-bag rounded-3xl p-3 sm:p-5">
                <h2 className="font-bold">
                  내 바구니 <span className="text-teal-700">{basket}개</span>
                </h2>
                <div
                  className="market-basket my-3 grid grid-cols-3 content-start gap-1 sm:grid-cols-4"
                  aria-label="장바구니"
                >
                  {Array.from({ length: basket }, (_, index) => (
                    <button
                      key={index}
                      disabled={correct}
                      aria-label={`${q.name} 한 개 빼기`}
                      onClick={() => setBasket((n) => n - 1)}
                      className="min-h-10 rounded-xl bg-amber-50"
                    >
                      <Picture id={q.picture} className="h-10 w-10 max-w-full sm:h-16 sm:w-16" />
                    </button>
                  ))}
                </div>
                <p className="mb-3 text-xs text-slate-500">바구니 속 그림을 누르면 한 개를 뺄 수 있어요.</p>
                <button
                  className="adventure-primary w-full"
                  disabled={correct}
                  onClick={() => check(String(basket))}
                >
                  주문 확인
                </button>
              </section>
            </div>
            {feedback && (
              <div className="feedback-card" role="status">
                <p className="font-bold">{correct ? '잘 찾았어요!' : '한 번 더 생각해 볼까요?'}</p>
                <p className="mt-1 text-sm">{feedback}</p>
                {correct && (
                  <button className="adventure-primary mt-3" onClick={next}>
                    {round + 1 === questions.length ? '탐험 마치기' : '다음 탐험'}
                  </button>
                )}
              </div>
            )}
          </>
        )
      )}
    </AdventureFrame>
  );
}
