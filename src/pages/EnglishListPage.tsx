import { useNavigate } from 'react-router-dom';
import { LearningCard } from '@/components/features';
import Picture from '@/components/games/Picture';
import ProgressRing from '@/components/ui/ProgressRing';
import { useProgressStore } from '@/stores/progress-store';
import { useSettingsStore } from '@/stores/settings-store';
import { ENGLISH_DATA } from '@/data';
import { hasPicture } from '@/data/picture-content';

export default function EnglishListPage() {
  const navigate = useNavigate();
  const { getCompletionPercentage, getCategoryProgress, isItemCompleted } = useProgressStore();
  const en = useSettingsStore((s) => s.language === 'en');
  const progress = getCompletionPercentage('english');
  const completedCount = getCategoryProgress('english').completed;

  return (
    <div className="lesson-list english-list">
      <div className="flex items-center justify-between">
        <h1>영어 놀이</h1>
        <ProgressRing progress={progress} size="sm" color="var(--color-english)">
          <span className="text-[9px] font-bold text-text-medium">
            {completedCount}/{ENGLISH_DATA.length}
          </span>
        </ProgressRing>
      </div>
      <div className="lesson-cover" data-i18n-ignore>
        <div>
          <strong>{en ? 'Big A, little a' : '대문자 A, 소문자 a'}</strong>
          {en ? 'Find the same letter in a word.' : '단어 속에서 같은 글자를 찾아봐요.'}
        </div>
        <img src="/assets/toys/scenes/english.webp" alt="" />
      </div>
      <div className="grid lesson-grid">
        {ENGLISH_DATA.map((item) => (
          <div key={item.id}>
            <LearningCard
              character={item.uppercase}
              label={item.lowercase}
              example={item.word}
              illustration={hasPicture(item.wordImage) && <Picture id={item.wordImage} />}
              completed={isItemCompleted(item.id)}
              category="english"
              onClick={() => navigate('/english/' + item.uppercase)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
