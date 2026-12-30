import { Link } from 'react-router-dom';
import { useJourney } from '@/stores/journey-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useProgressStore } from '@/stores/progress-store';
import { useGamificationStore } from '@/stores/gamification-store';
import { getGameConfig } from '@/data/game-configs';
import { pictureName, type PictureId } from '@/data/picture-content';
import { getWorlds, hats, worldLink } from '@/lib/journey';
import Picture from '@/components/games/Picture';
import { Companion } from '@/components/features/JourneyCard';

const accessories = [
  ['none', 0, '벗기', 'None'],
  ['flower', 3, '꽃', 'Flower'],
  ['bow', 12, '리본', 'Bow'],
  ['crown', 30, '왕관', 'Crown'],
] as const;
export default function JourneyPage() {
  const en = useSettingsStore((s) => s.language === 'en');
  const items = useProgressStore((s) => s.items);
  const { gameRecords, totalStars } = useGamificationStore();
  const { hat, friend } = useJourney();
  const map = getWorlds(items, gameRecords);
  const unlocked = map.findIndex((w) => !w.cleared);
  const friends: PictureId[] = [
    'bear',
    ...map.filter((w, i) => w.cleared && (unlocked < 0 || i < unlocked)).map((w) => w.friend),
  ];
  return (
    <div className="journey mx-auto w-full max-w-3xl p-4">
      <h1 className="mb-4 text-2xl font-black">{en ? 'World map' : '모험 지도'}</h1>
      <section className="trail-banner">
        <Companion />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="font-extrabold">
            {en ? 'Dress your friend' : '내 친구 꾸미기'} · ★ {totalStars}
          </h2>
          <div className="flex flex-wrap gap-1">
            {friends.map((id) => (
              <button
                key={id}
                className="trail-pill"
                aria-pressed={friend === id}
                aria-label={pictureName(id)}
                onClick={() => useJourney.setState({ friend: id })}
              >
                <Picture id={id} className="h-9 w-9" />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {accessories.map(([id, min, ko, eng]) => (
              <button
                key={id}
                className="trail-pill"
                aria-pressed={hat === id}
                disabled={totalStars < min}
                onClick={() => useJourney.setState({ hat: id })}
              >
                {hats[id]} {en ? eng : ko}
                {totalStars < min && ' ★' + min}
              </button>
            ))}
          </div>
        </div>
      </section>
      <p className="my-4 text-center text-sm font-bold">
        {en
          ? 'Trace three items and finish a game to meet each friend.'
          : '세 가지를 따라 쓰고 게임을 마치면 새 친구가 찾아와요.'}
      </p>
      <ol className="world-path">
        {map.map((w, i) => {
          const locked = unlocked !== -1 && i > unlocked;
          return (
            <li key={w.game} className={'world-stop ' + (locked ? 'opacity-70' : '')}>
              <Picture id={w.friend} className="h-16 w-16" />
              <div className="min-w-0 flex-1">
                <h2 className="font-extrabold">
                  {i + 1}. {en ? w.en : w.ko} · {locked ? '🔒' : w.cleared ? '✓' : w.done + '/4'}
                </h2>
                {!locked && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {w.stops.map((l) => (
                      <Link className="trail-pill text-lg" key={l.id} to={l.path} data-i18n-ignore>
                        {l.character} {items[l.id]?.completed && '✓'}
                      </Link>
                    ))}
                    <Link className="trail-start" to={worldLink(w.game)}>
                      <span>{getGameConfig(w.game)?.name}</span>
                      {w.played ? ' ✓' : ' →'}
                    </Link>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
