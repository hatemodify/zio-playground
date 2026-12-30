import { useCheckpoint } from '@/hooks/use-checkpoint';
import { useState } from 'react';
import { AdventureFrame, AdventureIntro, RoundProgress } from '@/components/games/AdventureFrame';
import Picture from '@/components/games/Picture';
import { RewardCelebration } from '@/components/features';
import { recommendedDifficulty, useGameLogic } from '@/hooks/use-game-logic';
import { useSettingsStore } from '@/stores/settings-store';
import { shuffled, pictureName, pictureEnglishName } from '@/data/picture-content';
import { mathCard } from '@/lib/practice';
import type { PracticeCard } from '@/stores/journey-store';

const fruits = ['apple', 'banana', 'strawberry'] as const;
const friends = ['rabbit', 'fox', 'bear', 'koala'] as const;
const chapters = [
  ['시장에서 과일 찾기', 'At the market'],
  ['도시락 채우기', 'Pack lunch'],
  ['친구에게 나눠 주기', 'Share with friends'],
  ['돗자리 꾸미기', 'Finish the picnic blanket'],
];
export default function PicnicTripPage() {
  const en = useSettingsStore((s) => s.language === 'en');
  const [difficulty, setDifficulty] = useState(() => recommendedDifficulty('picnic-trip'));
  const game = useGameLogic({ gameId: 'picnic-trip', category: 'discovery', difficulty });
  const [fruit, setFruit] = useState<(typeof fruits)[number]>('apple');
  const [step, setStep] = useState(0);
  const [count, setCount] = useState(0);
  const [served, setServed] = useState<string[]>([]);
  const [missed, setMissed] = useState(false);
  const [notice, setNotice] = useState('');
  const [reward, setReward] = useState(true);
  const guests = friends.slice(0, difficulty === 'easy' ? 2 : difficulty === 'normal' ? 3 : 4);
  const target = guests.length;
  const name = en ? pictureEnglishName(fruit) : pictureName(fruit);
  const pattern =
    difficulty === 'easy'
      ? ([fruit, 'grapes'] as const)
      : difficulty === 'normal'
        ? ([fruit, 'grapes', 'grapes'] as const)
        : ([fruit, 'grapes', 'orange'] as const);
  const sequence = [...pattern, ...pattern].slice(0, -1);
  const last = pattern[pattern.length - 1];
  const options = ['orange', fruit, 'grapes'] as const;
  useCheckpoint(
    game,
    { difficulty, fruit, step, count, served, missed, notice },
    (saved) => {
      setDifficulty(saved.difficulty);
      setFruit(saved.fruit);
      setStep(saved.step);
      setCount(saved.count);
      setServed(saved.served);
      setMissed(saved.missed);
      setNotice(saved.notice);
    },
    true,
  );

  function start() {
    setStep(0);
    setCount(0);
    setServed([]);
    setMissed(false);
    setNotice('');
    setReward(true);
    setFruit(shuffled(fruits)[0]);
    game.start(chapters.length);
  }
  function retry(card: PracticeCard, message: string) {
    if (!missed) game.wrongAnswer(card);
    setMissed(true);
    setNotice(message);
  }
  function advance() {
    if (!missed) game.addScore();
    setNotice('');
    setMissed(false);
    if (step === chapters.length - 1) game.finish();
    else setStep(step + 1);
  }
  const finished = game.state === 'reward' || game.state === 'success';
  return (
    <AdventureFrame
      title={en ? 'A picnic with Ddori' : '또리의 소풍 대작전'}
      subtitle={en ? 'Our friends are waiting in the meadow.' : '풀밭에서 친구들이 기다리고 있어요.'}
    >
      {game.state === 'ready' ? (
        <AdventureIntro
          title={en ? 'Pack a picnic for the forest friends' : '숲속 친구들과 소풍을 떠나요!'}
          difficulty={difficulty}
          onDifficulty={setDifficulty}
          onStart={start}
          instructions={
            en
              ? [
                  'Read the shopping list.',
                  'Pack one fruit per friend.',
                  'Finish the pattern on the blanket.',
                ]
              : [
                  '쪽지에 적힌 과일을 찾아요.',
                  '친구 수만큼 담아 하나씩 나눠 줘요.',
                  '돗자리 무늬를 완성해요.',
                ]
          }
        >
          <p className="mt-4 text-center font-bold">
            {en ? target + ' friends' : '오늘은 친구 ' + target + '명과 함께해요.'}
          </p>
        </AdventureIntro>
      ) : finished ? (
        <section className="adventure-intro text-center">
          <Picture id="tent" className="h-36 w-36" />
          <h2 className="my-4 text-2xl font-black">
            {en ? 'The picnic is ready!' : '함께 먹으니 더 맛있어요!'}
          </h2>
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
      ) : (
        <>
          <RoundProgress round={step + 1} total={4} />
          <section className="picnic-board">
            <h2>{chapters[step][en ? 1 : 0]}</h2>
            <div className="my-5 flex justify-center gap-2">
              {guests.map((id) =>
                step === 2 ? (
                  <button
                    key={id}
                    className="picnic-guest"
                    aria-label={en ? pictureEnglishName(id) : pictureName(id)}
                    disabled={served.includes(id)}
                    onClick={() => {
                      const next = [...served, id];
                      setServed(next);
                      if (next.length === target) advance();
                    }}
                  >
                    <Picture id={id} className="h-14 w-full" />
                    {served.includes(id) ? <Picture id={fruit} className="h-9 w-9" /> : '＋'}
                  </button>
                ) : (
                  <Picture key={id} id={id} className="h-14 w-14 sm:h-20 sm:w-20" />
                ),
              )}
            </div>
            <div className="picnic-mat">
              {step === 0 && (
                <>
                  <p>{en ? 'Find this fruit' : '쪽지와 같은 과일을 골라요'}</p>
                  <strong
                    className="my-3 inline-block rounded-xl bg-white px-6 py-2 text-3xl"
                    data-i18n-ignore
                  >
                    {name}
                  </strong>
                  <div className="flex justify-center gap-2">
                    {fruits.map((id) => (
                      <button
                        key={id}
                        className="picture-choice"
                        aria-label={en ? pictureEnglishName(id) : pictureName(id)}
                        onClick={() => {
                          if (id === fruit) advance();
                          else
                            retry(
                              { prompt: name, answer: fruit, options: [...fruits], pictures: [...fruits] },
                              en ? 'Look at the color.' : '과일의 색을 살펴봐요.',
                            );
                        }}
                      >
                        <Picture id={id} className="h-16 w-full" />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <p>{en ? 'One for each friend. How many?' : '친구마다 한 개씩! 몇 개를 담을까요?'}</p>
                  <div className="my-3 flex min-h-16 flex-wrap items-center justify-center rounded-xl bg-white">
                    {Array.from({ length: count }, (_, i) => (
                      <Picture key={i} id={fruit} className="h-10 w-10" />
                    ))}
                    <strong className="px-3 text-xl">{count}</strong>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      className="adventure-secondary"
                      disabled={count === 0}
                      onClick={() => setCount(count - 1)}
                    >
                      {en ? 'Remove' : '하나 빼기'}
                    </button>
                    <button
                      className="adventure-secondary"
                      disabled={count >= 6}
                      onClick={() => setCount(count + 1)}
                    >
                      {en ? 'Add one' : '하나 담기'}
                    </button>
                    <button
                      className="adventure-primary"
                      onClick={() =>
                        count === target
                          ? advance()
                          : retry(
                              mathCard('● '.repeat(target) + '= ?', target),
                              count < target
                                ? en
                                  ? 'Add more!'
                                  : '더 담아 봐요!'
                                : en
                                  ? 'Take some out.'
                                  : '조금 덜어 봐요.',
                            )
                      }
                    >
                      {en ? 'Pack' : '준비 끝'}
                    </button>
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <p>{en ? 'Tap each friend to share.' : '친구를 눌러 한 개씩 나눠 줘요.'}</p>
                  <div className="mt-4">
                    {guests.slice(served.length).map((id) => (
                      <Picture id={fruit} key={id} className="h-12 w-12" />
                    ))}
                  </div>
                </>
              )}
              {step === 3 && (
                <>
                  <p>{en ? 'Which fruit comes next?' : '돗자리의 마지막 무늬는 무엇일까요?'}</p>
                  <div className="my-4 flex items-center justify-center rounded-xl bg-white py-2">
                    {sequence.map((id, i) => (
                      <Picture key={i} id={id} className="h-12 w-[15%]" />
                    ))}
                    <b className="text-2xl">?</b>
                  </div>
                  <div className="flex justify-center gap-2">
                    {options.map((id) => (
                      <button
                        className="picture-choice"
                        aria-label={en ? pictureEnglishName(id) : pictureName(id)}
                        key={id}
                        onClick={() =>
                          id === last
                            ? advance()
                            : retry(
                                {
                                  prompt: '다음에 올 그림은?',
                                  english: 'What comes next?',
                                  sequence,
                                  answer: last,
                                  options: [...options],
                                  pictures: [...options],
                                },
                                en ? 'Find the repeating group.' : '앞에서 반복되는 무늬를 찾아봐요.',
                              )
                        }
                      >
                        <Picture id={id} className="h-14 w-full" />
                      </button>
                    ))}
                  </div>
                </>
              )}
              <p role="status" className="mt-2 min-h-6 text-teal-800">
                {notice}
              </p>
            </div>
          </section>
        </>
      )}
    </AdventureFrame>
  );
}
