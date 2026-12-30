import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Difficulty } from './AdventureFrame';
import Picture from './Picture';
import { type PictureId } from '@/data/picture-content';
import { voiceId } from '@/data/voice-lines';
import { useAutoVoice, useVoice } from '@/hooks/use-voice';
import { useSound } from '@/hooks/use-sound';
import { useSettingsStore } from '@/stores/settings-store';
import '@/styles/juice-order.css';

export interface JuiceRound {
  fruit: { id: PictureId; name: string; english: string };
  op: '+' | '-';
  start: number;
  delta: number;
  total: number;
  options: number[];
}

interface Props {
  round: JuiceRound;
  customer: PictureId;
  difficulty: Difficulty;
  alreadyMissed?: boolean;
  onCorrect: () => void;
  onWrong: () => void;
  onServe: () => void;
}

export default function JuiceOrder({ round, customer, difficulty, alreadyMissed = false, onCorrect, onWrong, onServe }: Props) {
  const [phase, setPhase] = useState<'fill' | 'change' | 'answer' | 'serve'>('fill');
  const [cup, setCup] = useState(0);
  const [missed, setMissed] = useState(alreadyMissed);
  const [hint, setHint] = useState('');
  const { play } = useSound();
  const { enabled, speak, stop } = useVoice();
  const language = useSettingsStore((s) => s.language);
  const reduced = useReducedMotion();
  useEffect(() => stop, [stop]);

  const en = language === 'en';
  const { fruit, start, delta, total, options } = round;
  const name = en ? fruit.english : fruit.name;
  const filling = phase === 'fill';
  const adding = filling || round.op === '+';
  const requested = filling ? start : delta;
  useAutoVoice(phase === 'fill' || phase === 'change'
    ? [voiceId.word(language, fruit.id), voiceId.number(language, requested)] : undefined);
  const changed = Math.abs(cup - start);
  const serving = phase === 'serve';
  const blending = phase === 'answer' && difficulty === 'hard' && !missed;
  const request = filling
    ? en ? `${name} × ${start}, please!` : `${name} ${start}개 주세요!`
    : adding
      ? en ? `Add ${delta} more, please!` : `${delta}개 더 넣어 주세요!`
      : en ? `Take out ${delta}, please!` : `${delta}개 빼 주세요!`;
  const title = filling ? (en ? 'My order' : '첫 주문') : (en ? 'I changed my mind!' : '주문을 바꿀게요!');
  const symbol = adding ? '+' : '−';

  function pour(step: 1 | -1) {
    if (phase !== 'fill' && phase !== 'change') return;
    if (adding !== (step === 1)) {
      setHint(adding ? (en ? 'Tap Add to put one in.' : '넣기를 눌러 하나 더 담아요.')
        : (en ? 'Tap Remove to take one out.' : '덜어내기를 눌러 하나 빼요.'));
      return;
    }
    setHint('');
    const next = cup + step;
    setCup(next);
    play(adding ? 'drag_drop' : 'button_click');
    if (filling && next === start) {
      setPhase('change');
      play('card_flip');
    } else if (!filling && next === total) {
      setPhase('answer');
    }
  }

  function answer(value: number) {
    if (phase !== 'answer') return;
    if (value !== total) {
      setMissed(true);
      onWrong();
      setHint(en ? 'Count the fruit one by one and try again.' : '믹서 안의 과일을 하나씩 세어 볼까요?');
      return;
    }
    if (!missed) onCorrect();
    else play('correct');
    setHint('');
    setPhase('serve');
  }

  return <div className="juice-order" data-i18n-ignore>
    <section className="juice-ticket" aria-label={en ? 'Order' : '주문서'} aria-live="polite">
      <Picture id={customer} className="h-14 w-14" />
      <motion.div key={filling ? 'first' : 'changed'} initial={reduced ? false : { y: 5, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <p className="text-sm font-bold text-teal-800">{serving ? (en ? 'Thank you!' : '고마워요!') : title}</p>
        <p className="juice-request">{serving ? (en ? `${name} juice is ready!` : `${name} 주스 완성!`) : request}</p>
      </motion.div>
      {enabled && <button type="button" className="juice-listen" aria-label={en ? 'Hear fruit and number' : '과일 이름과 숫자 듣기'}
        onClick={() => void speak([voiceId.word(language, fruit.id), voiceId.number(language, serving ? total : requested)])}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12" />
        </svg>
      </button>}
    </section>
    <div className="juice-kitchen">
    <div className="juice-blender" aria-label={en ? 'Blender' : '믹서'}>
      {blending ? <p className="juice-blending">{en ? 'Blending…' : '윙~ 갈고 있어요!'}</p>
        : <div className="juice-fruits" role="list">{Array.from({ length: cup }, (_, position) =>
          <motion.span key={position} role="listitem" initial={reduced ? false : { scale: 0.5, y: -18 }} animate={{ scale: 1, y: 0 }} transition={{ duration: 0.18 }}>
            <Picture id={fruit.id} label={`${name} ${position + 1}`} className="h-10 w-10" />
          </motion.span>)}</div>}
      {difficulty === 'easy' && <p className="juice-count" aria-live="polite">{en ? `Now ${cup}` : `지금 ${cup}개`}</p>}
    </div>
    <div className="mixer-base" aria-hidden="true"><i /></div>
    </div>
    <div className="juice-controls">
      {serving ? <>
        <p className="juice-equation" role="math" aria-label={`${start} ${symbol} ${delta} = ${total}`}>
          <span>{start}</span><em>{symbol}</em><span>{delta}</span><em>=</em><strong>{total}</strong>
        </p>
        <button type="button" className="adventure-primary mt-3 w-full" onClick={onServe}>{en ? 'Serve juice' : '주스 건네기'}</button>
      </> : phase === 'answer' ? <>
        <p className="juice-prompt">{en ? 'How many are there now?' : '이제 모두 몇 개일까요?'}</p>
        <div className="juice-options" role="group" aria-label={en ? 'Choose an answer' : '답 고르기'}>{options.map((option) =>
          <button key={option} className="juice-option" onClick={() => answer(option)} aria-label={en ? `Answer ${option}` : `답 ${option}`}>{option}</button>)}</div>
      </> : <>
        <p className="juice-prompt" aria-live="polite">
          {filling ? (en ? 'Fill the blender' : '처음 담기') : adding ? (en ? 'Add more' : '더 넣기') : (en ? 'Take out' : '빼기')}
          <strong>{filling ? cup : changed} / {requested}</strong>
        </p>
        <div className="juice-pour" role="group" aria-label={en ? 'Add or remove fruit' : '과일 넣고 덜기'}>
          <button className="juice-pour-button" onClick={() => pour(1)} aria-label={en ? `Add ${name}` : `${name} 넣기`}>
            <span aria-hidden="true">＋</span><Picture id={fruit.id} className="h-8 w-8" />{en ? 'Add' : '넣기'}
          </button>
          <button className="juice-pour-button" onClick={() => pour(-1)} disabled={filling} aria-label={en ? `Remove ${name}` : `${name} 덜어내기`}>
            <span aria-hidden="true">−</span>{en ? 'Remove' : '덜어내기'}
          </button>
        </div>
      </>}
    </div>
    <p className="juice-feedback" role="status">{hint}</p>
  </div>;
}
