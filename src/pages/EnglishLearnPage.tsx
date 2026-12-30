import { useVoice } from '@/hooks/use-voice';
import { useSettingsStore } from '@/stores/settings-store';
import type { EnglishItem } from '@/data/english';
import Picture from '@/components/games/Picture';
import SpeakButton from '@/components/ui/SpeakButton';
import { hasPicture, pictureName, shuffled } from '@/data/picture-content';
import { lessonClip, voiceId } from '@/data/voice-lines';
import { useCallback, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import LearningScreen from '@/components/features/LearningScreen';
import { ENGLISH_DATA, getEnglishByCharacter } from '@/data';

export default function EnglishLearnPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const item = useMemo(() => {
    if (!id) return undefined;
    return getEnglishByCharacter(id);
  }, [id]);

  const picture = item && hasPicture(item.wordImage) ? item.wordImage : null;

  const currentIndex = useMemo(() => {
    if (!item) return -1;
    return ENGLISH_DATA.findIndex((e) => e.id === item.id);
  }, [item]);

  const handleNext = useCallback(() => {
    if (currentIndex >= 0 && currentIndex < ENGLISH_DATA.length - 1) {
      navigate(`/english/${ENGLISH_DATA[currentIndex + 1].uppercase}`, { replace: true });
    } else {
      navigate('/english');
    }
  }, [currentIndex, navigate]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      navigate(`/english/${ENGLISH_DATA[currentIndex - 1].uppercase}`, { replace: true });
    }
  }, [currentIndex, navigate]);

  if (!item) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-4">
        <p className="text-lg text-text-medium">알파벳을 찾을 수 없어요</p>
      </div>
    );
  }

  return (
    <div className="lesson-detail">
      <LearningScreen
        key={item.id}
        id={item.id}
        character={item.uppercase}
        category="english"
        reading={
          picture
            ? [voiceId.letter(item.uppercase), lessonClip('en', picture, item.word)]
            : voiceId.letter(item.uppercase)
        }
        onNext={currentIndex < ENGLISH_DATA.length - 1 ? handleNext : undefined}
        onPrev={currentIndex > 0 ? handlePrev : undefined}
        topContent={
          <div className="flex flex-col items-center gap-3 pt-2">
            <motion.div
              className="flex items-baseline gap-3"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              key={item.id}
            >
              <span className="font-display text-[100px] font-extrabold leading-none text-english">
                {item.uppercase}
              </span>
              <span className="font-display text-[60px] font-bold leading-none text-english/85">
                {item.lowercase}
              </span>
            </motion.div>
            <SpeakButton clip={voiceId.letter(item.uppercase)} label={`${item.uppercase} 듣기`} size="sm" />
          </div>
        }
        bottomContent={<LetterPair item={item} />}
      />
    </div>
  );
}

function LetterPair({ item }: { item: EnglishItem }) {
  const { uppercase, lowercase, word, wordImage } = item;
  const picture = hasPicture(wordImage) ? wordImage : null;
  const en = useSettingsStore((s) => s.language === 'en');
  const { speak } = useVoice();
  const [choice, setChoice] = useState('');
  const [options] = useState(() =>
    shuffled([
      lowercase,
      ...shuffled(ENGLISH_DATA.filter((l) => l.id !== item.id))
        .slice(0, 2)
        .map((l) => l.lowercase),
    ]),
  );
  const correct = choice === lowercase;
  const wordClip = picture && lessonClip('en', picture, word);

  function choose(letter: string) {
    setChoice(letter);
    const clip = voiceId.letter(uppercase);
    void speak(letter === lowercase && wordClip ? [clip, wordClip] : clip);
  }

  return (
    <section className="letter-pair" data-i18n-ignore>
      <div className="word-sample flex w-full items-center gap-4 rounded-2xl bg-bg-soft p-4">
        {picture && <Picture id={picture} label={en ? word : pictureName(picture)} className="h-16 w-16" />}
        <div className="flex min-w-0 flex-1 flex-col text-left">
          <span className="font-display text-xl font-bold text-text-dark">
            <strong className="text-english">{correct ? lowercase : uppercase}</strong>
            {word.slice(1)}
          </span>
          <span className="text-sm text-text-medium">{item.wordKorean}</span>
        </div>
        {wordClip && <SpeakButton clip={wordClip} label={en ? 'Hear ' + word : word + ' 듣기'} />}
      </div>
      <h2 role="status">
        {correct
          ? en
            ? `${uppercase} and ${lowercase} are the same letter!`
            : `${uppercase}와 ${lowercase}, 같은 글자예요!`
          : choice
            ? en
              ? `Look at ${uppercase} and ${lowercase} above. Try again.`
              : `위에 있는 ${uppercase}와 ${lowercase}를 보고 다시 찾아봐요.`
            : en
              ? `Which is the lowercase ${uppercase}?`
              : `${uppercase}의 소문자를 찾아봐요.`}
      </h2>
      <div role="group" aria-label={en ? 'Lowercase letters' : '소문자 고르기'}>
        {options.map((letter) => (
          <button
            key={letter}
            aria-pressed={letter === choice}
            data-correct={correct}
            disabled={correct && letter !== choice}
            onClick={() => choose(letter)}
          >
            {letter}
          </button>
        ))}
      </div>
    </section>
  );
}
