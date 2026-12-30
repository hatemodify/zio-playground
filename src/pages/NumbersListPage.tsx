import { Link, useNavigate } from 'react-router-dom';
import { LearningCard } from '@/components/features';
import Picture from '@/components/games/Picture';
import ProgressRing from '@/components/ui/ProgressRing';
import { useProgressStore } from '@/stores/progress-store';
import { useSettingsStore } from '@/stores/settings-store';
import { NUMBERS_DATA } from '@/data';
import type { NumberItem } from '@/data/numbers';
import { stories } from '@/data/math-lessons';

function Quantity({ item }: { item: NumberItem }) {
  const tens = item.number <= 10 ? 0 : Math.floor(item.number / 10);
  const ones = item.number - tens * 10;
  return (
    <span className="number-preview" aria-hidden="true">
      {tens > 0 && (
        <span>
          {Array.from({ length: tens }, (_, i) => (
            <b key={i}>10</b>
          ))}
        </span>
      )}
      {ones > 0 && (
        <span>
          {Array.from({ length: ones }, (_, i) => (
            <Picture key={i} id={item.object} />
          ))}
        </span>
      )}
    </span>
  );
}

export default function NumbersListPage() {
  const navigate = useNavigate();
  const { getCompletionPercentage, getCategoryProgress, isItemCompleted, mathStories } = useProgressStore();
  const en = useSettingsStore((s) => s.language === 'en');
  const progress = getCompletionPercentage('numbers');
  const completedCount = getCategoryProgress('numbers').completed;

  function jump(n: number) {
    const card = document.getElementById('number-card-' + n);
    card?.scrollIntoView({ block: 'start' });
    card?.querySelector('button')?.focus({ preventScroll: true });
  }

  return (
    <div className="lesson-list numbers-list">
      <div className="flex items-center justify-between">
        <h1>숫자 놀이</h1>
        <ProgressRing progress={progress} size="sm" color="var(--color-numbers)">
          <span className="text-[9px] font-bold text-text-medium">
            {completedCount}/{NUMBERS_DATA.length}
          </span>
        </ProgressRing>
      </div>
      <Link className="math-cover" to="/numbers/math" data-i18n-ignore>
        <div>
          <strong>{en ? 'Add & subtract' : '덧셈·뺄셈 배우기'}</strong>
          <span>{en ? 'Count and share snacks with Bunny.' : '토끼와 간식을 담고 나눠요.'}</span>
          <b>
            {en ? 'Stories' : '이야기'} {mathStories.length}/{stories.length}
          </b>
        </div>
        <img src="/assets/toys/scenes/picnic-trip.webp" alt="" />
        <span aria-hidden="true">→</span>
      </Link>
      <div
        className="number-jump"
        role="group"
        data-i18n-ignore
        aria-label={en ? 'Jump to numbers' : '숫자 구간으로 이동'}
      >
        {NUMBERS_DATA.filter((item) => item.number % 10 === 1).map(({ number }) => (
          <button key={number} onClick={() => jump(number)}>
            {number}–{number + 9}
          </button>
        ))}
      </div>
      <div className="lesson-grid grid">
        {NUMBERS_DATA.map((item) => (
          <div key={item.id} id={'number-card-' + item.number}>
            <LearningCard
              character={item.character}
              label={en ? item.englishName : item.koreanName}
              illustration={<Quantity item={item} />}
              completed={isItemCompleted(item.id)}
              category="numbers"
              onClick={() => navigate('/numbers/' + item.number)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
