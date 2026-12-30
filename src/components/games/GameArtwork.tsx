import { playScene } from '@/data/play-scenes';

export default function GameArtwork({ gameId }: { gameId: string }) {
  const scene = playScene(gameId);
  if (!scene) return null;
  return <div aria-hidden="true" className="game-artwork game-artwork-story" style={scene.style}>
    <img src={scene.src} alt="" width="720" height="444" decoding="async" />
  </div>;
}
