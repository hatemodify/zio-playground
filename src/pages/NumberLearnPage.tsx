import { useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import LearningScreen from '@/components/features/LearningScreen';
import SpeakButton from '@/components/ui/SpeakButton';
import { getNumberByValue, NUMBERS_MAX } from '@/data';
import { useSettingsStore } from '@/stores/settings-store';
import { voiceId } from '@/data/voice-lines';
import { useVoice } from '@/hooks/use-voice';
import type { NumberItem } from '@/data/numbers';
import { pictureEnglishName } from '@/data/picture-content';
import Picture from '@/components/games/Picture';

/** A ten-frame holds two rows of five, so "10" becomes a shape the eye can read at a glance. */
const FRAME_SIZE = 10;

export default function NumberLearnPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const language = useSettingsStore((s) => s.language);

  const numId = Number(id);
  const item = useMemo(() => getNumberByValue(numId), [numId]);

  const handleNext = useCallback(() => {
    if (numId < NUMBERS_MAX) {
      navigate(`/numbers/${numId + 1}`, { replace: true });
    } else {
      navigate('/numbers');
    }
  }, [numId, navigate]);

  const handlePrev = useCallback(() => {
    if (numId > 1) {
      navigate(`/numbers/${numId - 1}`, { replace: true });
    }
  }, [numId, navigate]);

  if (!item) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-4">
        <p className="text-lg text-text-medium">숫자를 찾을 수 없어요</p>
      </div>
    );
  }

  return (
    <div className="lesson-detail">
      <LearningScreen
        key={item.id}
        id={item.id}
        character={item.character}
        category="numbers"
        reading={voiceId.number(language, item.number)}
        onNext={numId < NUMBERS_MAX ? handleNext : undefined}
        onPrev={numId > 1 ? handlePrev : undefined}
        topContent={
          <div className="flex flex-col items-center gap-3 pt-2">
            <motion.span
              className="font-display text-[120px] font-extrabold leading-none text-numbers"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              key={item.id}
            >
              {item.character}
            </motion.span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-lg font-medium text-text-medium">
                {item.koreanName}
                <SpeakButton
                  clip={voiceId.number('ko', item.number)}
                  label={`${item.koreanName} 듣기`}
                  size="sm"
                />
              </span>
              <span className="text-text-light">/</span>
              <span className="flex items-center gap-1.5 text-lg font-medium text-text-medium">
                {item.englishName}
                <SpeakButton
                  clip={voiceId.number('en', item.number)}
                  label={`${item.englishName} 듣기`}
                  size="sm"
                />
              </span>
            </div>
          </div>
        }
        bottomContent={<CountingInteraction item={item} />}
      />
    </div>
  );
}

function CountingInteraction({ item }: { item: NumberItem }) {
  const { number: count, object, objectLabel } = item;
  const language = useSettingsStore((s) => s.language);
  const en = language === 'en';
  const { speak, stop } = useVoice();
  const [touched, setTouched] = useState<number[]>([]);
  const frames = Math.ceil(count / FRAME_SIZE);
  const tens = Math.floor(count / FRAME_SIZE);
  const ones = count % FRAME_SIZE;
  const label = en ? pictureEnglishName(object) : objectLabel;

  function countOne(index: number) {
    if (touched.includes(index)) return;
    setTouched([...touched, index]);
    void speak(voiceId.number(language, touched.length + 1));
  }

  return (
    <section className="counting-panel" data-i18n-ignore>
      <h2>
        {touched.length === count
          ? en
            ? `You counted ${count}!`
            : `모두 세었어요! ${item.koreanName}!`
          : en
            ? 'Tap each picture to count.'
            : `${objectLabel}, 하나씩 눌러 세어 봐요.`}
      </h2>
      <div data-ten-frames={frames}>
        {Array.from({ length: frames }, (_, frame) => {
          const start = frame * FRAME_SIZE;
          const size = Math.min(FRAME_SIZE, count - start);
          const full = size === FRAME_SIZE;
          return (
            <div
              key={frame}
              role="group"
              aria-label={
                full
                  ? en
                    ? `Ten-frame ${frame + 1}`
                    : `10개 묶음 ${frame + 1}`
                  : en
                    ? `Ones: ${size}`
                    : `낱개 ${size}개`
              }
            >
              {Array.from({ length: FRAME_SIZE }, (_, k) => {
                const i = start + k;
                if (k >= size) return <span key={i} aria-hidden="true" />;
                const order = touched.indexOf(i) + 1;
                return (
                  <button
                    key={i}
                    disabled={!!order}
                    aria-pressed={!!order}
                    onClick={() => countOne(i)}
                    aria-label={`${label} ${i + 1}`}
                  >
                    <Picture id={object} />
                    {order > 0 && <b>{order}</b>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      {count >= FRAME_SIZE && (
        <p>
          {en
            ? `${tens} × 10${ones ? ' + ' + ones : ''} = ${count}`
            : `10개 묶음 ${tens}개${ones ? ' + 낱개 ' + ones + '개' : ''} = ${count}`}
        </p>
      )}
      <div className="count-actions">
        <strong role="status">
          {touched.length} / {count}
        </strong>
        <button
          disabled={!touched.length}
          onClick={() => {
            stop();
            setTouched([]);
          }}
        >
          ↻ {en ? 'Count again' : '다시 세기'}
        </button>
      </div>
    </section>
  );
}
