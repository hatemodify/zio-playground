import { StickerPicture } from '@/components/games/StickerPicture';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listArt, removeArt, type Artwork } from '@/lib/gallery';
import { useSettingsStore } from '@/stores/settings-store';
import { COLORING_PAGES } from '@/data/coloring-pages';
import ColoringArtwork from '@/components/games/ColoringArtwork';

export default function GalleryPage() {
  const en = useSettingsStore((s) => s.language === 'en');
  const [items, setItems] = useState<Artwork[]>();
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState('');
  useEffect(() => {
    listArt()
      .then(setItems)
      .catch(() => setError(true));
  }, []);
  const active = items?.find((a) => a.id === selected);
  const visible = active ? [active] : items;
  return (
    <div className="journey mx-auto w-full max-w-4xl p-4">
      <h1 className="text-2xl font-black">{en ? 'My gallery' : '내 작품함'}</h1>
      <div className="my-4 flex flex-wrap gap-3">
        {active ? (
          <button className="trail-pill" onClick={() => setSelected('')}>
            {en ? 'All pictures' : '전체 작품'}
          </button>
        ) : (
          <>
            <Link className="trail-start" to="/games/coloring">
              {en ? 'Color a picture' : '색칠하러 가기'}
            </Link>
            <Link className="trail-pill" to="/games/free-draw">
              {en ? 'Draw a picture' : '그리러 가기'}
            </Link>
          </>
        )}
      </div>
      {error && <p role="alert">{en ? 'Storage unavailable.' : '기기 저장소를 확인해 주세요.'}</p>}
      {items?.length === 0 && (
        <div className="adventure-intro text-center">
          {en ? 'Your saved pictures will appear here.' : '그림을 완성하거나 저장하면 여기에 모여요.'}
        </div>
      )}
      <div className={active ? 'mx-auto max-w-lg' : 'grid grid-cols-2 gap-4 sm:grid-cols-3'}>
        {visible?.map((item) => {
          const page = item.kind === 'color' && COLORING_PAGES.find((p) => p.id === item.page);
          return (
            <article key={item.id} className="rounded-3xl bg-white p-3 text-center shadow-card">
              <button className="w-full" onClick={() => setSelected(item.id)}>
                <div className={active ? 'w-full' : 'flex aspect-square items-center justify-center'}>
                  {item.kind === 'stickers' ? (
                    <StickerPicture scene={item.scene} />
                  ) : item.kind === 'color' ? (
                    page && <ColoringArtwork page={page} fills={item.fills} className="h-full w-full" />
                  ) : (
                    <img
                      src={item.image}
                      alt={en ? 'My drawing' : '내 그림'}
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <p className="my-2 text-sm font-bold">
                  {new Date(item.created).toLocaleDateString(en ? 'en' : 'ko')} ·{' '}
                  {page ? page.name : en ? 'Artwork' : '작품'}
                </p>
              </button>
              {active && (
                <div className="flex justify-center gap-3">
                  <Link
                    className="trail-start"
                    to={'/games/' + (item.kind === 'stickers' ? 'animal-playground' : page ? 'coloring' : 'free-draw') + '?art=' + item.id}
                  >
                    {en ? 'Edit a copy' : '이어서 그리기'}
                  </Link>
                  <button
                    className="trail-pill"
                    onClick={async () => {
                      if (!confirm(en ? 'Delete this picture?' : '이 작품을 지울까요?')) return;
                      try {
                        await removeArt(item.id);
                        setItems(await listArt());
                        setSelected('');
                      } catch {
                        setError(true);
                      }
                    }}
                  >
                    {en ? 'Delete' : '삭제'}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
