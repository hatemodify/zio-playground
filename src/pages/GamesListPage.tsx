import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import GameCard from '@/components/features/GameCard';
import { useGamificationStore } from '@/stores/gamification-store';
import { GAME_CONFIGS } from '@/data/game-configs';
import { useSettingsStore } from '@/stores/settings-store';

const FILTERS = [
  { id: 'all', label: '기본 놀이' },
  { id: 'learning', label: '배우며 놀기' },
  { id: 'play', label: '신나게 놀기' },
  { id: 'new', label: '새로운 탐험' },
  { id: 'advanced', label: '심화 놀이' },
] as const;
type Filter = (typeof FILTERS)[number]['id'];
export default function GamesListPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const records = useGamificationStore((s) => s.gameRecords);
  const language = useSettingsStore((s) => s.language);
  const isLearning = (game: (typeof GAME_CONFIGS)[number]) =>
    game.kind ? game.kind === 'learning' : game.categories.length > 0;
  const visible = GAME_CONFIGS.filter((game) => {
    if (filter === 'advanced') return game.advanced;
    if (game.advanced) return false;
    return (
      filter === 'all' ||
      (filter === 'new' ? game.isNew : filter === 'learning' ? isLearning(game) : !isLearning(game))
    );
  });
  return (
    <div className="game-library mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-8 pt-3 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-800">미니 게임</h1>
        <span className="game-library-count rounded-full px-3 py-1 text-sm font-bold">
          {language === 'en'
            ? `${visible.length} / ${GAME_CONFIGS.length} Games`
            : `${visible.length} / ${GAME_CONFIGS.length}개 게임`}
        </span>
      </div>
      {filter === 'all' && (
        <section className="game-library-hero game-library-starter overflow-hidden rounded-[28px]">
          <div className="game-library-starter-copy">
            <h2 className="text-2xl font-extrabold leading-snug text-slate-800 sm:text-3xl">
              {language === 'en' ? 'Ddori’s Toy Town' : '또리의 장난감 마을'}
            </h2>
            <p className="mt-2 text-sm text-slate-700">
              {language === 'en'
                ? 'Play with blocks or make a sticker picture!'
                : '블록을 쌓고 스티커로 마을도 꾸며요.'}
            </p>
            <Link className="adventure-primary mt-4 inline-block text-sm" to="/games/block-pop">
              {language === 'en' ? 'Play Block Pop' : '블록 팡팡 시작'}
            </Link>
            <Link className="game-library-starter-other" to="/games/animal-playground">
              {language === 'en' ? 'Sticker play →' : '스티커 놀이 →'}
            </Link>
          </div>
          <img
            src="/assets/toys/scenes/toy-shop.webp"
            alt=""
            width="1120"
            height="466"
            decoding="async"
            className="game-library-starter-art"
          />
        </section>
      )}
      <div className="library-filters flex flex-wrap gap-2" role="group" aria-label="게임 종류">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`game-library-filter min-h-11 rounded-full px-5 py-2.5 text-sm font-bold ${filter === item.id ? 'is-selected' : ''}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {(['learning', 'play'] as const).map((kind) => {
        const games = visible.filter((game) => isLearning(game) === (kind === 'learning'));
        if (!games.length) return null;
        return (
          <section key={kind}>
            <div className="mb-4 flex flex-wrap items-baseline gap-3">
              <h2 className="text-xl font-extrabold text-slate-800">
                {kind === 'learning' ? '학습 게임' : '놀이 게임'}
              </h2>
              <p className="text-sm text-slate-500">
                {kind === 'learning' ? '작은 도전으로 생각하는 힘을 키워요' : '정답 걱정 없이 마음껏 즐겨요'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
              {games.map((game) => (
                <GameCard
                  key={game.id}
                  gameId={game.id}
                  name={game.name}
                  description={game.description}
                  maxStars={game.maxStars}
                  bestScore={records
                    .filter((record) => record.gameId === game.id)
                    .reduce((best, record) => Math.max(best, record.stars), 0)}
                  onClick={() => navigate(`/games/${game.id}`)}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
