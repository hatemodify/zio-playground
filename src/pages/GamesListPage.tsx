import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import GameCard from '@/components/features/GameCard';
import { useGamificationStore } from '@/stores/gamification-store';
import { GAME_CONFIGS } from '@/data/game-configs';
import { PLAY_SCENES } from '@/data/play-scenes';
import { useSettingsStore } from '@/stores/settings-store';

const FILTERS = [{ id: 'all', label: '모두 보기' }, { id: 'learning', label: '배우며 놀기' }, { id: 'play', label: '신나게 놀기' }, { id: 'new', label: '새로운 탐험' }, { id: 'advanced', label: '심화 놀이' }] as const;
type Filter = typeof FILTERS[number]['id'];
export default function GamesListPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const records = useGamificationStore((s) => s.gameRecords);
  const language = useSettingsStore((s) => s.language);
  const isLearning = (game: typeof GAME_CONFIGS[number]) => game.kind ? game.kind === 'learning' : game.categories.length > 0;
  const visible = GAME_CONFIGS.filter((game) => {
    if (filter === 'advanced') return game.advanced;
    if (game.advanced) return false;
    return filter === 'all' || (filter === 'new' ? game.isNew : filter === 'learning' ? isLearning(game) : !isLearning(game));
  });
  return <div className="game-library mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-8 pt-3 sm:px-6">
    <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold text-slate-800">미니 게임</h1><span className="game-library-count rounded-full px-3 py-1 text-sm font-bold">{language === 'en' ? `${GAME_CONFIGS.length} Games` : `${GAME_CONFIGS.length}개 게임`}</span></div>
    <section className="game-library-hero game-library-starter overflow-hidden rounded-[28px]">
      <div className="game-library-starter-copy">
        <h2 className="text-2xl font-extrabold leading-snug text-slate-800 sm:text-3xl">{language === 'en' ? 'Block Pop' : '블록 팡팡'}</h2>
        <p className="mt-2 text-sm text-slate-700">{language === 'en' ? 'Fill an empty square and watch the line pop!' : '빈칸에 블록을 놓으면 한 줄이 팡!'}</p>
        <Link className="adventure-primary mt-4 inline-block text-sm" to="/games/block-pop">{language === 'en' ? 'Play Block Pop' : '블록 팡팡 시작'}</Link>
        <Link className="game-library-starter-other" to="/games/vehicle-missions">오늘의 탐험 시작 →</Link>
      </div>
      <img src={PLAY_SCENES['block-pop']} alt="" width="640" height="426" decoding="async" className="game-library-starter-art" />
    </section>
    <div className="flex flex-wrap gap-2" role="group" aria-label="게임 종류">{FILTERS.map((item) => <button key={item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}
      className={`game-library-filter min-h-11 rounded-full px-5 py-2.5 text-sm font-bold ${filter === item.id ? 'is-selected' : ''}`}>{item.label}</button>)}</div>
    {(['learning', 'play'] as const).map((kind) => {
      const games = visible.filter((game) => isLearning(game) === (kind === 'learning'));
      if (!games.length) return null;
      return <section key={kind}><div className="mb-4 flex flex-wrap items-baseline gap-3"><h2 className="text-xl font-extrabold text-slate-800">{kind === 'learning' ? '학습 게임' : '놀이 게임'}</h2><p className="text-sm text-slate-500">{kind === 'learning' ? '작은 도전으로 생각하는 힘을 키워요' : '정답 걱정 없이 마음껏 즐겨요'}</p></div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-5">{games.map((game) => <GameCard key={game.id} gameId={game.id} name={game.name} description={game.description} focus={game.focus ?? (kind === 'learning' ? '관찰 · 사고력' : '표현 · 즐거움')} isNew={game.isNew}
          bestScore={records.filter((record) => record.gameId === game.id).reduce((best, record) => Math.max(best, record.stars), 0)} onClick={() => navigate(`/games/${game.id}`)} />)}</div>
      </section>;
    })}
  </div>;
}
