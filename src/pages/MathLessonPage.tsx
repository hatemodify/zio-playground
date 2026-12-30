import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import Picture from '@/components/games/Picture';
import SpeakButton from '@/components/ui/SpeakButton';
import {
  answerOptions,
  firstUnfinished,
  paths,
  stories,
  storyId,
  storyText,
  type Story,
} from '@/data/math-lessons';
import { shuffled } from '@/data/picture-content';
import { voiceId } from '@/data/voice-lines';
import { useAutoVoice, useVoice } from '@/hooks/use-voice';
import { useSound } from '@/hooks/use-sound';
import { useSettingsStore } from '@/stores/settings-store';
import { useProgressStore } from '@/stores/progress-store';

type Phase = 'count' | 'decide' | 'move' | 'answer' | 'show';
const sign = (change: number) => (change > 0 ? '+' : '−');

function NumberPath({ start, end, max }: { start: number; end: number; max: number }) {
  return (
    <div className="number-path" aria-hidden="true">
      {Array.from({ length: max + 1 }, (_, n) => (
        <span key={n} data-end={end === n} data-start={n === start}>
          {n > Math.min(start, end) && n <= Math.max(start, end) && <i>{end > start ? '→' : '←'}</i>}
          {n}
        </span>
      ))}
    </div>
  );
}

function Equation({ start, end }: { start: number; end: number }) {
  return (
    <div className="math-equation" data-testid="math-equation">
      <b>{start}</b> {sign(end - start)} <b>{Math.abs(end - start)}</b> = <b>{end}</b>
    </div>
  );
}

interface LessonProps {
  story: Story;
  next: () => void;
  restart: () => void;
  last: boolean;
  guided: boolean;
  en: boolean;
}

function Lesson({ story, next, restart, last, guided, en }: LessonProps) {
  const { food, start, change } = story;
  const words = storyText(story, en);
  const lang = en ? 'en' : 'ko';
  const t = (ko: string, english: string) => (en ? english : ko);
  const max = paths.find((p) => p.key === story.path)!.max;
  const joining = change > 0;
  const amount = Math.abs(change);
  const end = start + change;
  const [options] = useState(() => shuffled(answerOptions(end, max)));
  const [phase, setPhase] = useState<Phase>('count');
  const [counted, setCounted] = useState<number[]>([]);
  const [moved, setMoved] = useState<number[]>([]);
  const [retry, setRetry] = useState(false);
  const [reverse, setReverse] = useState(false);
  const finish = useProgressStore((s) => s.finishMathStory);
  const { speak } = useVoice();
  const autoRead = useSettingsStore((s) => s.autoRead);
  const { play } = useSound();
  const shown = phase === 'show';
  const activeMoves = reverse ? [] : moved;
  const total = start + (joining ? 1 : -1) * activeMoves.length;
  const present = (i: number) => (joining ? i < total : i < start && !activeMoves.includes(i));
  const clip = (key: string) => voiceId.math(lang, key);
  const name = storyId(story);

  const narration =
    phase === 'count'
      ? [clip(name + '-first'), clip('count')]
      : phase === 'decide' && retry
        ? [clip(joining ? 'brings' : 'eats'), clip('choose')]
        : phase === 'decide'
          ? [clip(name + '-action'), clip('choose')]
          : phase === 'move'
            ? [clip(name + '-action'), clip(joining ? 'add' : 'take')]
            : phase === 'answer'
              ? [clip(retry ? (end === 0 ? 'none' : 'retry') : joining ? 'total' : 'left')]
              : [
                  clip(name + (reverse ? '-inverse' : '-equation')),
                  clip(reverse ? 'reverse' : end === 0 ? 'none' : 'equal'),
                ];
  // Keep the final counted number audible before advancing to the next prompt.
  const countedLast = (phase === 'decide' && !retry) || (guided && phase === 'move');
  const movedLast = guided && phase === 'answer' && !retry;
  const autoPrompt =
    countedLast || movedLast ? [voiceId.number(lang, countedLast ? start : end), ...narration] : narration;
  useAutoVoice(autoRead ? autoPrompt : undefined);

  function countOne(i: number) {
    if (!present(i) || counted.includes(i)) return;
    const updated = [...counted, i];
    setCounted(updated);
    play('button_click');
    const countClip = voiceId.number(lang, updated.length);
    if (phase === 'count' && updated.length === start) {
      setCounted([]);
      setPhase(guided ? 'move' : 'decide');
      if (autoRead) return;
    }
    void speak(countClip);
  }
  function decide(add: boolean) {
    if (add !== joining) {
      setRetry(true);
      return;
    }
    setRetry(false);
    setPhase('move');
  }
  function transfer(i: number) {
    if (phase !== 'move' || moved.includes(i)) return;
    const updated = [...moved, i];
    setMoved(updated);
    play('button_click');
    if (updated.length === amount) setPhase('answer');
    if (guided && (!autoRead || updated.length < amount))
      void speak(voiceId.number(lang, start + (joining ? updated.length : -updated.length)));
  }
  function check(n: number) {
    if (n !== end) {
      setCounted([]);
      setRetry(true);
      return;
    }
    finish(name);
    setCounted([]);
    setRetry(false);
    setPhase('show');
    play('correct');
  }

  const countPrompt = t('하나씩 눌러 세어 봐요.', 'Tap each snack to count.');
  const decidePrompt = t('쟁반에 더 담을까요? 꺼낼까요?', 'Put more on the tray or take some away?');
  const actionPrompt = joining
    ? t('토끼 옆 간식을 눌러 더 담아요.', 'Tap the snacks next to Bunny.')
    : t('쟁반의 간식을 눌러 토끼에게 줘요.', 'Tap snacks on the tray for Bunny.');
  const resultPrompt = reverse
    ? t(
        joining
          ? `${end}개에서 ${amount}개를 빼면 다시 ${start}개예요.`
          : `${end}개에 ${amount}개를 더하면 다시 ${start}개예요.`,
        joining ? `Take away ${amount} to get back to ${start}.` : `Add ${amount} to get back to ${start}.`,
      )
    : end === 0
      ? t('하나도 없으면 0개예요.', 'None left means zero.')
      : t(
          joining
            ? `${start}개에 ${amount}개를 더하면 ${end}개예요.`
            : `${start}개에서 ${amount}개를 빼면 ${end}개예요.`,
          joining ? `${start} and ${amount} more make ${end}.` : `${start} take away ${amount} leaves ${end}.`,
        );
  const prompt =
    phase === 'count'
      ? countPrompt
      : phase === 'decide'
        ? decidePrompt
        : phase === 'move'
          ? actionPrompt
          : phase === 'answer'
            ? words.result
            : resultPrompt;
  const counter =
    phase === 'count'
      ? counted.length + ' / ' + start
      : phase === 'move'
        ? moved.length + ' / ' + amount
        : null;
  const canCount = phase === 'count' || phase === 'answer';
  const handoff = phase === 'move' && joining;
  const sub = phase === 'move' && !joining;
  const slots = Array.from({ length: max }, (_, i) => i);
  const suggested = slots.find((i) => present(i) && !counted.includes(i));
  return (
    <section className="math-lesson">
      <div className="math-story">
        <div role="status">
          <p>
            {phase === 'count'
              ? words.first
              : shown
                ? t('그림을 식으로 읽어 봐요.', 'Read the picture as an equation.')
                : words.action}
          </p>
          <h2>{prompt}</h2>
        </div>
        <SpeakButton clip={narration} label={t('이야기 듣기', 'Hear the story')} />
      </div>
      <div className="snack-picnic">
        <div className="bunny-row">
          <Picture id="rabbit" className="bunny-guide" />
          {handoff ? (
            <div className="snack-reserve" role="group" aria-label={t('더 담을 간식', 'Snacks to add')}>
              {Array.from({ length: amount }, (_, i) => (
                <button
                  key={i}
                  disabled={moved.includes(i)}
                  aria-label={t(`${words.food} 더 담기 ${i + 1}`, `Add snack ${i + 1}`)}
                  onClick={() => transfer(i)}
                >
                  {!moved.includes(i) && <Picture id={food} />}
                </button>
              ))}
            </div>
          ) : (
            <div className="bunny-bubble">
              {phase === 'count'
                ? t('처음에', 'At first')
                : phase === 'decide'
                  ? t('어떻게 될까?', 'What changes?')
                  : sub
                    ? t('나에게 줘!', 'For me!')
                    : reverse
                      ? t('다시 처음', 'Back again')
                      : joining
                        ? t('모두', 'In all')
                        : t('남은 간식', 'Snacks left')}
            </div>
          )}
          {counter && <strong className="math-count">{counter}</strong>}
          {shown && <strong className="math-count">{total}</strong>}
        </div>
        <div className="snack-frame" role="group" aria-label={t('간식 쟁반', 'Snack tray')}>
          {slots.map((i) => {
            const there = present(i);
            const removed = !joining && i < start && !there;
            const order = counted.indexOf(i) + 1;
            const active = there && ((canCount && !order) || sub);
            const label = sub ? t('토끼에게 주기', 'Give to Bunny') : t('세기', 'Count');
            return (
              <button
                key={i}
                disabled={!active}
                data-removed={removed}
                data-added={there && i >= start}
                data-counted={!!order}
                data-suggest={active && (phase === 'count' || sub || retry) && i === suggested}
                aria-label={
                  there ? `${label} ${i + 1}` : removed ? t('먹은 자리', 'Taken away') : t('빈칸', 'Empty')
                }
                onClick={() => (sub ? transfer(i) : countOne(i))}
              >
                {(there || removed) && (
                  <motion.span key={removed ? 'gone' : 'here'} initial={{ scale: 0.78 }} animate={{ scale: 1 }}>
                    <Picture id={food} />
                  </motion.span>
                )}
                {order > 0 && <b>{order}</b>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="math-response">
        {phase === 'count' && (
          <p>
            {t(
              '손가락으로 짚을 때마다 숫자가 하나씩 늘어요.',
              'One tap for each snack. Count each one just once.',
            )}
          </p>
        )}
        {phase === 'decide' && (
          <>
            <div className="math-choices">
              <button onClick={() => decide(true)}>{t('더 담기', 'Put more in')}</button>
              <button onClick={() => decide(false)}>{t('꺼내기', 'Take away')}</button>
            </div>
            {retry && (
              <p role="alert">
                {joining
                  ? t('토끼가 가져오면 더 많아져요.', 'Bunny brings more. The group gets bigger.')
                  : t('토끼가 먹으면 더 적어져요.', 'Bunny eats some. The group gets smaller.')}
              </p>
            )}
          </>
        )}
        {phase === 'move' && (
          <>
            <p>
              {t(`처음 ${start}개`, `Started with ${start}`)} ·{' '}
              {joining
                ? t(`${amount}개 더 담기`, `Add ${amount}`)
                : t(`${amount}개 주기`, `Give away ${amount}`)}
            </p>
            {guided && <NumberPath start={start} end={total} max={max} />}
          </>
        )}
        {phase === 'answer' && (
          <>
            <div
              className="math-choices math-answers"
              role="group"
              aria-label={t('개수 고르기', 'Choose how many')}
            >
              {options.map((n) => (
                <button key={n} onClick={() => check(n)}>
                  {n}
                </button>
              ))}
            </div>
            <p role="status">
              {retry
                ? end === 0
                  ? t(
                      '비어 있어요. 하나도 없다는 수를 찾아볼까요?',
                      'The tray is empty. Which number means none?',
                    )
                  : t('쟁반에 남은 간식만 다시 짚어 봐요.', 'Tap to recount just the snacks on the tray.')
                : t('간식을 다시 눌러 세어 봐도 좋아요.', 'You can tap to count again.')}
            </p>
          </>
        )}
        {shown && (
          <>
            <Equation start={reverse ? end : start} end={total} />
            <NumberPath start={reverse ? end : start} end={total} max={max} />
            <div className="math-choices">
              <button onClick={() => setReverse(!reverse)}>
                {reverse ? t('원래대로', 'Go back') : t('반대로 보기', 'See the reverse')}
              </button>
              {last ? (
                <Link className="math-next" to="/numbers">
                  {t('수업 마치기', 'Finish')}
                </Link>
              ) : (
                <button className="math-next" onClick={next}>
                  {t('다음 이야기', 'Next story')} →
                </button>
              )}
            </div>
          </>
        )}
        <button className="math-restart" onClick={restart}>
          ↻ {t('처음부터 해 보기', 'Try from the start')}
        </button>
      </div>
    </section>
  );
}

export default function MathLessonPage() {
  const completed = useProgressStore((s) => s.mathStories);
  const en = useSettingsStore((s) => s.language === 'en');
  const [index, setIndex] = useState(() => Math.max(0, firstUnfinished(completed)));
  const [attempt, setAttempt] = useState(0);
  const story = stories[index];
  const chapter = stories.filter((s) => s.path === story.path);
  const { stop } = useVoice();
  function go(i: number) {
    stop();
    setIndex(i);
    setAttempt((n) => n + 1);
  }
  const guided = story.path === 'more' || story.path === 'less';
  return (
    <div className="math-class" data-i18n-ignore>
      <header>
        <h1>{en ? 'Snack time maths' : '또리의 간식 수학'}</h1>
        <Link to="/numbers">{en ? 'Numbers' : '숫자 목록'}</Link>
      </header>
      <div className="math-paths" role="group" aria-label={en ? 'Choose a lesson' : '수업 고르기'}>
        {paths.map((p, i) => {
          const next = firstUnfinished(completed, p.key);
          return (
            <button
              key={p.key}
              aria-pressed={story.path === p.key}
              onClick={() => go(next < 0 ? stories.findIndex((s) => s.path === p.key) : next)}
            >
              <b aria-hidden="true">{next < 0 ? '✓' : i + 1}</b> {en ? p.en : p.ko}
            </button>
          );
        })}
      </div>
      <div className="math-trail">
        <strong>{guided ? (en ? 'Together' : '함께 해요') : en ? 'On your own' : '스스로 해요'}</strong>
        <div>
          {chapter.map((s, i) => (
            <button
              key={storyId(s)}
              aria-current={s === story ? 'step' : undefined}
              aria-label={en ? 'Story ' + (i + 1) : `이야기 ${i + 1}`}
              onClick={() => go(stories.indexOf(s))}
            >
              {completed.includes(storyId(s)) ? '✓' : i + 1}
            </button>
          ))}
        </div>
      </div>
      <Lesson
        key={index + ':' + attempt}
        story={story}
        en={en}
        guided={guided}
        next={() => go(index + 1)}
        last={index === stories.length - 1}
        restart={() => go(index)}
      />
    </div>
  );
}
