import { useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Picture from '@/components/games/Picture';
import { hasPicture } from '@/data/picture-content';
import { useSettingsStore } from '@/stores/settings-store';
import { LearningCard } from '@/components/features';
import ProgressRing from '@/components/ui/ProgressRing';
import { useProgressStore } from '@/stores/progress-store';
import { HANGUL_CONSONANTS, HANGUL_VOWELS } from '@/data';
import { HANGUL_SYLLABLES, HANGUL_DATA } from '@/data/hangul';
import { cn } from '@/lib/cn';

type TabType = 'consonant' | 'vowel' | 'syllable';

export default function HangulListPage() {
  const navigate = useNavigate();
  const { getCompletionPercentage, getCategoryProgress, isItemCompleted } = useProgressStore();
  const [params, setParams] = useSearchParams();
  const activeTab: TabType =
    params.get('tab') === 'syllable' ? 'syllable' : params.get('tab') === 'vowel' ? 'vowel' : 'consonant';
  const vowel = HANGUL_VOWELS.find((v) => v.character === params.get('vowel'))?.character ?? 'ㅏ';
  const en = useSettingsStore((s) => s.language === 'en');

  const progress = getCompletionPercentage('hangul');
  const completedCount = getCategoryProgress('hangul').completed;

  const items =
    activeTab === 'syllable'
      ? HANGUL_SYLLABLES.filter((item) => item.vowel === vowel)
      : activeTab === 'consonant'
        ? HANGUL_CONSONANTS
        : HANGUL_VOWELS;

  const handleCardClick = useCallback(
    (item: (typeof HANGUL_CONSONANTS)[number]) => {
      navigate(`/hangul/${item.character}`);
    },
    [navigate],
  );

  return (
    <div className="lesson-list hangul-list">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1>한글 놀이</h1>
        <ProgressRing progress={progress} size="sm" color="var(--color-hangul)">
          <span className="text-[9px] font-bold text-text-medium">
            {completedCount}/{HANGUL_DATA.length}
          </span>
        </ProgressRing>
      </div>

      <div className="lesson-cover" data-i18n-ignore>
        <div>
          <strong>ㄱ + ㅏ = 가</strong>
          {en ? 'Put the letters together to make a syllable.' : '자음과 모음을 붙여 글자를 만들어요.'}
        </div>
        <img src="/assets/toys/scenes/hangul.webp" alt="" />
      </div>
      <div className="flex gap-2 rounded-2xl bg-hangul/10 p-1">
        {[
          { key: 'consonant' as TabType, label: '자음 (ㄱ-ㅎ)' },
          { key: 'vowel' as TabType, label: '모음 (ㅏ-ㅣ)' },
          { key: 'syllable' as TabType, label: '글자 (가나다)' },
        ].map((tab) => (
          <button
            key={tab.key}
            className={cn(
              'flex-1 rounded-xl py-2.5 text-sm font-bold transition-all',
              'touch-manipulation select-none',
              activeTab === tab.key ? 'bg-hangul text-white shadow-button' : 'text-text-medium',
            )}
            aria-pressed={activeTab === tab.key}
            onClick={() => setParams({ tab: tab.key })}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'syllable' && (
        <section className="hangul-composer" aria-label="모음별 글자 학습">
          <h2 className="text-lg font-extrabold text-hangul">자음과 모음이 만나 글자가 돼요</h2>
          <p className="my-2 text-sm text-slate-600">
            모음을 바꾸고, 아래 글자를 골라 따라 써요. 모두 140글자!
          </p>
          <div className="grid grid-cols-5 gap-2">
            {HANGUL_VOWELS.map((item) => (
              <button
                key={item.id}
                aria-label={`${item.character} 모음 글자`}
                aria-pressed={vowel === item.character}
                className={`min-h-11 rounded-xl text-xl font-bold ${vowel === item.character ? 'bg-hangul text-white' : 'bg-white text-hangul'}`}
                onClick={() => setParams({ tab: 'syllable', vowel: item.character }, { replace: true })}
              >
                {item.character}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid lesson-grid">
        {items.map((item) => (
          <div key={item.id}>
            <LearningCard
              character={item.character}
              label={item.representativeWord}
              illustration={hasPicture(item.wordImage) && <Picture id={item.wordImage} />}
              completed={isItemCompleted(item.id)}
              category="hangul"
              onClick={() => handleCardClick(item)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
