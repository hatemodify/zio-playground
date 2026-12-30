import { useState } from 'react';
import { Link } from 'react-router-dom';
import ClockFace from '@/components/games/ClockFace';
import Picture from '@/components/games/Picture';
import { dueQuestions, useJourney } from '@/stores/journey-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useAutoVoice, useVoice } from '@/hooks/use-voice';
import { useSound } from '@/hooks/use-sound';
import { GAME_CONFIGS } from '@/data/game-configs';

export default function PracticePage() {
  const { misses: allQuestions, solve } = useJourney();
  const misses = dueQuestions(allQuestions);
  const nextReview = allQuestions
    .filter((q) => q.due && GAME_CONFIGS.some((g) => g.id === q.gameId))
    .map((q) => q.due)
    .sort()[0];
  const [neededHelp, setNeededHelp] = useState(false);
  const [status, setStatus] = useState<'ready' | 'correct' | 'wrong' | 'silent'>('ready');
  const { speak, stop } = useVoice({ always: true });
  const { play } = useSound();
  const en = useSettingsStore((s) => s.language === 'en');
  const current = misses[0];
  const q = current?.question;
  const correct = status === 'correct';
  useAutoVoice(q?.clip, () => setStatus((old) => (old === 'correct' ? old : 'silent')));
  return (
    <div className="journey mx-auto w-full max-w-xl p-4 text-center">
      <h1 className="mb-4 text-2xl font-black">
        {en ? 'Try again' : '다시 풀기'} · {misses.length}
      </h1>
      {!q ? (
        <section className="adventure-intro">
          <Picture id="trophy" />
          <h2 className="my-5 text-xl font-extrabold">{en ? 'All caught up!' : '다 풀었어요!'}</h2>
          {nextReview && (
            <p className="mb-4 text-sm">
              {en ? 'Next review' : '다음 복습'} · {nextReview}
            </p>
          )}
          <Link to="/" className="trail-start">
            {en ? 'Home' : '홈으로'}
          </Link>
        </section>
      ) : (
        <section className="adventure-intro">
          <p>{GAME_CONFIGS.find((g) => g.id === current.gameId)?.name}</p>
          <h2 data-i18n-ignore={!!q.clip || undefined} className="my-4 text-2xl font-extrabold">
            {en && q.english ? q.english : q.prompt}
          </h2>
          {q.clip && (
            <button
              className="trail-start"
              onClick={async () => {
                if (!(await speak(q.clip!)) && dueQuestions(useJourney.getState().misses)[0] === current)
                  setStatus((old) => (old === 'correct' ? old : 'silent'));
              }}
            >
              🔊 {en ? 'Listen' : '듣기'}
            </button>
          )}
          {q.clock !== undefined && <ClockFace time={q.clock} className="mx-auto max-w-48" />}
          {q.picture && <Picture id={q.picture} />}
          {q.sequence && (
            <div className="my-3 flex flex-wrap items-center justify-center gap-1">
              {q.sequence.map((id, i) => (
                <Picture key={i} id={id} className="h-10 w-10" />
              ))}
              <span className="text-xl font-bold">?</span>
            </div>
          )}
          <div className="my-5 flex flex-wrap justify-center gap-3">
            {q.options.map((option, i) => (
              <button
                key={i}
                disabled={correct}
                aria-label={q.pictures ? option : undefined}
                className="picture-choice min-h-16 min-w-16 flex-1 px-2 text-xl"
                onClick={() => {
                  const ok = option === q.answer;
                  if (!ok) setNeededHelp(true);
                  setStatus(ok ? 'correct' : 'wrong');
                  play(ok ? 'correct' : 'wrong');
                }}
              >
                {q.pictures ? (
                  <Picture id={q.pictures[i]} label={option} className="h-16 w-16" />
                ) : (
                  <span data-i18n-ignore={!!q.clip || undefined}>{option}</span>
                )}
              </button>
            ))}
          </div>
          <p role="status" className="my-4 font-extrabold">
            {correct ? (
              en ? (
                'You got it!'
              ) : (
                '잘했어요!'
              )
            ) : status === 'wrong' ? (
              en ? (
                'Try once more!'
              ) : (
                '한 번 더 생각해 봐요!'
              )
            ) : status === 'silent' ? (
              <span data-i18n-ignore>{q.hint}</span>
            ) : (
              ''
            )}
          </p>
          {correct && (
            <button
              className="trail-start"
              onClick={() => {
                stop();
                solve(neededHelp);
                setNeededHelp(false);
                setStatus('ready');
              }}
            >
              {en ? 'Next' : '다음'}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
