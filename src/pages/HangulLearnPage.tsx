import Picture from '@/components/games/Picture';
import SpeakButton from '@/components/ui/SpeakButton';
import { hasPicture, pictureName } from '@/data/picture-content';
import { lessonClip, voiceId } from '@/data/voice-lines';
import { useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import LearningScreen from '@/components/features/LearningScreen';
import { HANGUL_DATA, getHangulByCharacter } from '@/data';
import { HANGUL_CONSONANTS, HANGUL_VOWELS, HANGUL_SYLLABLES, type HangulItem } from '@/data/hangul';
import { useSettingsStore } from '@/stores/settings-store';

export default function HangulLearnPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const language = useSettingsStore((state) => state.language);

  const item = useMemo(() => {
    if (!id) return undefined;
    return getHangulByCharacter(id);
  }, [id]);

  const picture = item && hasPicture(item.wordImage) ? item.wordImage : null;

  const currentIndex = useMemo(() => {
    if (!item) return -1;
    return HANGUL_DATA.findIndex((h) => h.id === item.id);
  }, [item]);

  const handleNext = useCallback(() => {
    if (currentIndex >= 0 && currentIndex < HANGUL_DATA.length - 1) {
      navigate(`/hangul/${HANGUL_DATA[currentIndex + 1].character}`, { replace: true });
    } else {
      navigate('/hangul');
    }
  }, [currentIndex, navigate]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      navigate(`/hangul/${HANGUL_DATA[currentIndex - 1].character}`, { replace: true });
    }
  }, [currentIndex, navigate]);

  if (!item) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-4">
        <p className="text-lg text-text-medium">글자를 찾을 수 없어요</p>
      </div>
    );
  }

  return (
    <div className="lesson-detail">
      <LearningScreen
        key={item.id}
        id={item.id}
        character={item.character}
        category="hangul"
        reading={
          picture
            ? [voiceId.hangul(item.character), lessonClip('ko', picture, item.representativeWord)]
            : voiceId.hangul(item.character)
        }
        onNext={currentIndex < HANGUL_DATA.length - 1 ? handleNext : undefined}
        onPrev={currentIndex > 0 ? handlePrev : undefined}
        topContent={
          <div className="flex flex-col items-center gap-3 pt-2">
            <motion.span
              data-i18n-ignore
              className="text-[100px] font-bold leading-none text-hangul"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              key={item.id}
            >
              {item.character}
            </motion.span>
            <div className="flex items-center gap-2">
              {item.type === 'syllable' ? (
                <p data-i18n-ignore className="hangul-equation" aria-label="글자 조합">
                  <span>{item.consonant}</span> + <span>{item.vowel}</span> = <strong>{item.character}</strong>
                </p>
              ) : (
                <span data-i18n-ignore className="text-base font-medium text-text-medium">
                  {item.name}
                </span>
              )}
              <SpeakButton
                clip={voiceId.hangul(item.character)}
                label={language === 'en' ? `Listen to ${item.name}` : `${item.name} 듣기`}
                size="sm"
              />
            </div>
          </div>
        }
        bottomContent={
          item.type === 'syllable' ? (
            <div className="flex flex-col gap-3">
              {picture && (
                <div className="flex items-center gap-4 rounded-2xl bg-bg-soft p-4" data-testid="syllable-word">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-hangul/15">
                    <Picture id={picture} label={pictureName(picture)} className="h-14 w-14" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span data-i18n-ignore className="text-lg font-bold text-text-dark">
                      <strong className="text-hangul">{item.character}</strong>
                      {item.representativeWord.slice(1)}
                    </span>
                    <span className="text-sm text-text-medium">
                      {language === 'en' ? (
                        <>
                          A word that starts with “<span data-i18n-ignore>{item.character}</span>”
                        </>
                      ) : (
                        <>“{item.character}”로 시작하는 단어</>
                      )}
                    </span>
                  </div>
                  <SpeakButton
                    clip={lessonClip('ko', picture, item.representativeWord)}
                    label={
                      language === 'en'
                        ? `Listen to ${item.representativeWord}`
                        : `${item.representativeWord} 듣기`
                    }
                  />
                </div>
              )}
              <section className="hangul-composer" aria-label="글자 만들기">
                <h2 className="mb-3 text-center font-bold text-hangul">자음과 모음을 바꿔 보세요</h2>
                <div className="grid grid-cols-7 gap-1" role="group" aria-label="자음 고르기">
                  {HANGUL_CONSONANTS.map((part) => (
                    <button
                      key={part.id}
                      className="hangul-part"
                      aria-label={`자음 ${part.character}`}
                      aria-pressed={part.character === item.consonant}
                      onClick={() => {
                        const next = HANGUL_SYLLABLES.find(
                          (syllable) => syllable.consonant === part.character && syllable.vowel === item.vowel,
                        );
                        if (next) navigate(`/hangul/${next.character}`, { replace: true });
                      }}
                    >
                      {part.character}
                    </button>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-5 gap-1" role="group" aria-label="모음 고르기">
                  {HANGUL_VOWELS.map((part) => (
                    <button
                      key={part.id}
                      className="hangul-part"
                      aria-label={`모음 ${part.character}`}
                      aria-pressed={part.character === item.vowel}
                      onClick={() => {
                        const next = HANGUL_SYLLABLES.find(
                          (syllable) =>
                            syllable.vowel === part.character && syllable.consonant === item.consonant,
                        );
                        if (next) navigate(`/hangul/${next.character}`, { replace: true });
                      }}
                    >
                      {part.character}
                    </button>
                  ))}
                </div>
                <Link
                  className="mt-4 block text-center text-sm font-bold text-hangul underline"
                  to={`/hangul?tab=syllable&vowel=${item.vowel}`}
                >
                  가나다 글자 목록
                </Link>
              </section>
            </div>
          ) : (
            <>
              <div className="word-sample flex items-center gap-4 rounded-2xl bg-bg-soft p-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-hangul/15 text-2xl font-bold text-hangul">
                  {picture ? (
                    <Picture id={picture} label={pictureName(picture)} className="h-14 w-14" />
                  ) : (
                    <span data-i18n-ignore>{item.character}</span>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span data-i18n-ignore className="text-lg font-bold text-text-dark">
                    <strong className="text-hangul">{item.representativeWord[0]}</strong>
                    {item.representativeWord.slice(1)}
                  </span>
                  <span className="text-sm text-text-medium">
                    {language === 'en' ? (
                      <>
                        A word containing “<span data-i18n-ignore>{item.name}</span>”
                      </>
                    ) : (
                      <>첫 글자에서 “{item.character}” 찾기</>
                    )}
                  </span>
                </div>
                {picture && (
                  <SpeakButton
                    clip={lessonClip('ko', picture, item.representativeWord)}
                    label={
                      language === 'en'
                        ? `Listen to ${item.representativeWord}`
                        : `${item.representativeWord} 듣기`
                    }
                  />
                )}
              </div>
              <SyllableExamples item={item} en={language === 'en'} />
            </>
          )
        }
      />
    </div>
  );
}

// Lead with the example word, then change just one part to compare the sounds.
function SyllableExamples({ item, en }: { item: HangulItem; en: boolean }) {
  const consonant = item.type === 'consonant';
  const matches = HANGUL_SYLLABLES.filter((s) => (consonant ? s.consonant : s.vowel) === item.character);
  const examples = matches
    .sort((a, b) => {
      const rank = (s: HangulItem) => (s.character === item.representativeWord[0] ? 0 : s.wordImage ? 1 : 2);
      return rank(a) - rank(b);
    })
    .slice(0, 3);
  return (
    <section className="syllable-examples" data-i18n-ignore>
      <h2>
        {en
          ? 'Choose a syllable to write.'
          : consonant
            ? '다른 모음을 붙여 볼까요?'
            : '다른 자음을 붙여 볼까요?'}
      </h2>
      <div>
        {examples.map((s) => (
          <Link key={s.id} to={'/hangul/' + s.character}>
            <span>
              {s.consonant} + {s.vowel}
            </span>
            <strong>{s.character}</strong>
          </Link>
        ))}
      </div>
    </section>
  );
}
