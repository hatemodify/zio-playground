import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdventureFrame } from '@/components/games/AdventureFrame';
import { StickerIcon, StickerPicture } from '@/components/games/StickerPicture';
import {
  backgrounds,
  backgroundUrl,
  collections,
  maxSize,
  maxStickers,
  minSize,
  sceneSchema,
  stickerAt,
  type PlaygroundScene,
  type Sticker,
} from '@/data/playground';
import { readArt, saveArt } from '@/lib/gallery';
import { usePlaygroundStore } from '@/stores/playground-store';
import { useGamificationStore } from '@/stores/gamification-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useSound } from '@/hooks/use-sound';
import RewardCelebration from '@/components/features/RewardCelebration';

const pageSize = 12;
const themes = Object.keys(backgrounds) as PlaygroundScene['theme'][];
const clamp = (n: number, margin: number) => Math.max(margin, Math.min(100 - margin, n));
function bounded(sticker: Sticker): Sticker {
  return { ...sticker, x: clamp(sticker.x, sticker.size / 2), y: clamp(sticker.y, (sticker.size * 5) / 6) };
}

interface Drag {
  pointer: number;
  index: number;
  startX: number;
  startY: number;
  sticker: Sticker;
}

export default function AnimalPlaygroundPage() {
  const { scene, save } = usePlaygroundStore();
  const [selected, setSelected] = useState(-1);
  const [collection, setCollection] = useState(0);
  const [page, setPage] = useState(0);
  const [history, setHistory] = useState<PlaygroundScene[]>([]);
  const [party, setParty] = useState(false);
  const [open, setOpen] = useState(false);
  const [rewards, setRewards] = useState<string[]>([]);
  const [saved, setSaved] = useState<PlaygroundScene>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [params, setParams] = useSearchParams();
  const art = params.get('art');
  const [ghost, setGhost] = useState<{ x: number; y: number; sticker: Sticker; width: number }>();
  const drag = useRef<Drag | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const runId = useRef(crypto.randomUUID());
  const celebrated = useRef(false);
  const completeGame = useGamificationStore((s) => s.completeGame);
  const en = useSettingsStore((s) => s.language === 'en');
  const { play } = useSound();
  const count = scene.stickers.length;
  const current = scene.stickers[selected];
  const items = collections[collection].items;
  const pages = Math.ceil(items.length / pageSize);
  const t = (ko: string, english: string) => (en ? english : ko);

  useEffect(() => {
    if (!art) return;
    let active = true;
    void readArt(art)
      .then((item) => {
        if (!active) return;
        if (item?.kind !== 'stickers') throw new Error();
        const copy = sceneSchema.parse(item.scene);
        setHistory([usePlaygroundStore.getState().scene]);
        save(copy);
        setSaved(copy);
      })
      .catch(() => {
        if (active) setError(en ? 'Cannot open this picture.' : '작품을 열 수 없어요.');
      })
      .finally(() => {
        if (active) setParams({}, { replace: true });
      });
    return () => {
      active = false;
    };
  }, [art, save, setParams, en]);

  function change(next: PlaygroundScene, selection = -1) {
    setHistory((previous) => [...previous.slice(-29), scene]);
    save(next);
    setSelected(selection);
    setError('');
    setParty(false);
    play('button_click');
  }
  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    save(previous);
    setHistory(history.slice(0, -1));
    setSelected(-1);
    setParty(false);
    setError('');
  }
  function add(sticker: Sticker) {
    if (count < maxStickers) change({ ...scene, stickers: [...scene.stickers, bounded(sticker)] }, count);
  }
  function addByTap(id: string) {
    // Spread new stickers out until the first open row is full.
    const xs = [50, 27, 73, 12, 88];
    const slots = [61, 31, 84, 16].flatMap((y) => xs.map((x) => ({ x, y })));
    const spot =
      slots.find(({ x, y }) => !scene.stickers.some((s) => Math.abs(s.x - x) < 14 && Math.abs(s.y - y) < 21)) ??
      slots[count % slots.length];
    add(stickerAt(id, spot.x, spot.y));
  }
  function edit(index: number, patch: Partial<Sticker>) {
    const stickers = scene.stickers.slice();
    stickers[index] = bounded({ ...stickers[index], ...patch });
    change({ ...scene, stickers }, index);
  }
  function remove(index: number) {
    change({ ...scene, stickers: scene.stickers.filter((_, i) => i !== index) });
  }
  function keyDown(e: KeyboardEvent, index: number) {
    const sticker = scene.stickers[index];
    const step = e.shiftKey ? 5 : 2;
    switch (e.key) {
      case 'ArrowLeft':
        edit(index, { x: sticker.x - step });
        break;
      case 'ArrowRight':
        edit(index, { x: sticker.x + step });
        break;
      case 'ArrowUp':
        edit(index, { y: sticker.y - step });
        break;
      case 'ArrowDown':
        edit(index, { y: sticker.y + step });
        break;
      case 'Delete':
      case 'Backspace':
        remove(index);
        break;
      default:
        return;
    }
    e.preventDefault();
  }
  function start(e: PointerEvent<HTMLButtonElement>, sticker: Sticker, index = -1) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { pointer: e.pointerId, index, sticker, startX: e.clientX, startY: e.clientY };
    setParty(false);
  }
  function cancel() {
    drag.current = null;
    setGhost(undefined);
  }
  function move(e: PointerEvent, release: boolean) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !board.current) return;
    const rect = board.current.getBoundingClientRect();
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const placing = d.index === -1;
    const x = placing ? e.clientX : rect.left + (d.sticker.x * rect.width) / 100 + dx;
    const y = placing ? e.clientY : rect.top + (d.sticker.y * rect.height) / 100 + dy;
    const moved = Math.hypot(dx, dy) > 5;
    if (!release) {
      if (moved) setGhost({ x, y, sticker: d.sticker, width: (rect.width * d.sticker.size) / 100 });
      return;
    }
    cancel();
    if (!moved) {
      if (placing) addByTap(d.sticker.id);
      return;
    }
    if (placing && (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom)) return;
    const point = { x: ((x - rect.left) * 100) / rect.width, y: ((y - rect.top) * 100) / rect.height };
    if (placing) add({ ...d.sticker, ...point });
    else edit(d.index, point);
  }

  async function complete() {
    if (art || saving || count < 3) return;
    setSelected(-1);
    setSaving(true);
    setError('');
    try {
      if (saved !== scene) await saveArt({ kind: 'stickers', scene });
      setSaved(scene);
      if (!celebrated.current) {
        setRewards(
          completeGame({
            gameId: 'animal-playground',
            category: 'play',
            runId: runId.current,
            score: count,
            stars: 2,
            duration: 0,
            completedAt: new Date().toISOString(),
          }),
        );
        celebrated.current = true;
      }
      setOpen(true);
      setParty(true);
      play('confetti');
    } catch {
      setError(
        t(
          '작품함에 저장하지 못했어요. 기기 저장 공간을 확인해 주세요.',
          'Could not save. Check device storage.',
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdventureFrame
      title="상상 마을 놀이터"
      subtitle={t('스티커를 누르거나 그림 위로 끌어와요.', 'Tap a sticker or drag it onto your picture.')}
    >
      <div
        className="sticker-studio"
        data-i18n-ignore="true"
        inert={!!art || saving}
        onPointerMove={(e) => move(e, false)}
        onPointerUp={(e) => move(e, true)}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
      >
        <div className="landscape-row">
          <button
            className="landscape-scroll"
            aria-label={t('이전 배경', 'Scroll backgrounds left')}
            onClick={() => strip.current?.scrollBy({ left: -225 })}
          >
            ‹
          </button>
          <div
            ref={strip}
            className="landscape-picker"
            role="group"
            aria-label={t('놀이터 배경', 'Backgrounds')}
          >
            {themes.map((theme) => (
              <button
                key={theme}
                aria-pressed={scene.theme === theme}
                onClick={() => {
                  if (theme !== scene.theme) change({ ...scene, theme }, selected);
                }}
              >
                {theme === 'paper' ? (
                  <span className="blank-paper" />
                ) : (
                  <img src={backgroundUrl(theme)} alt="" draggable={false} />
                )}
                {backgrounds[theme][en ? 1 : 0]}
              </button>
            ))}
          </div>
          <button
            className="landscape-scroll"
            aria-label={t('다음 배경', 'Scroll backgrounds right')}
            onClick={() => strip.current?.scrollBy({ left: 225 })}
          >
            ›
          </button>
        </div>
        <div className="sticker-workspace">
          <div className="sticker-easel">
            <StickerPicture
              scene={scene}
              editor={{
                board,
                selected,
                dancing: party,
                select: setSelected,
                keyDown,
                startDrag: (i) => (e) => start(e, scene.stickers[i], i),
              }}
            />
            <div className="sticker-tools" role="group" aria-label={t('스티커 편집', 'Edit sticker')}>
              <button
                disabled={!current || current.size <= minSize}
                onClick={() => edit(selected, { size: Math.max(minSize, current.size - 4) })}
              >
                <b aria-hidden="true">−</b>
                {t('작게', 'Shrink')}
              </button>
              <button
                disabled={!current || current.size >= maxSize}
                onClick={() => edit(selected, { size: Math.min(maxSize, current.size + 4) })}
              >
                <b aria-hidden="true">＋</b>
                {t('크게', 'Grow')}
              </button>
              <button disabled={!current} onClick={() => edit(selected, { angle: (current.angle + 30) % 360 })}>
                <b aria-hidden="true">↻</b>
                {t('돌리기', 'Turn')}
              </button>
              <button disabled={!current} onClick={() => edit(selected, { flipped: !current.flipped })}>
                <b aria-hidden="true">⇄</b>
                {t('뒤집기', 'Flip')}
              </button>
              <button
                disabled={!current || count >= maxStickers}
                onClick={() => add({ ...current, x: current.x + (current.x > 60 ? -16 : 16) })}
              >
                <b aria-hidden="true">❐</b>
                {t('복사', 'Copy')}
              </button>
              <button disabled={!current} className="sticker-remove" onClick={() => remove(selected)}>
                <b aria-hidden="true">×</b>
                {t('떼기', 'Remove')}
              </button>
            </div>
          </div>
          <section className="sticker-tray" aria-label={t('스티커 상자', 'Stickers')}>
            <div className="sticker-tabs" role="group" aria-label={t('스티커 종류', 'Sticker groups')}>
              {collections.map((group, i) => (
                <button
                  key={group.ko}
                  aria-pressed={collection === i}
                  onClick={() => {
                    setCollection(i);
                    setPage(0);
                  }}
                >
                  <img src={group.items[0].src} alt="" draggable={false} />
                  {en ? group.en : group.ko}
                </button>
              ))}
            </div>
            <div className="sticker-sheet" role="group" aria-label={t('스티커 고르기', 'Choose a sticker')}>
              {items.slice(page * pageSize, (page + 1) * pageSize).map((item) => (
                <button
                  key={item.id}
                  aria-label={en ? item.english : item.name}
                  disabled={count >= maxStickers}
                  onPointerDown={(e) => start(e, stickerAt(item.id, 50, 50))}
                  onClick={(e) => {
                    if (e.detail === 0) addByTap(item.id);
                  }}
                >
                  <img src={item.src} alt="" draggable={false} />
                </button>
              ))}
            </div>
            <div className="sticker-pages">
              <button
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
                aria-label={t('이전 스티커', 'Previous stickers')}
              >
                ‹
              </button>
              <strong aria-live="polite">
                {en ? collections[collection].en : collections[collection].ko} · {page + 1} / {pages}
              </strong>
              <button
                disabled={page === pages - 1}
                onClick={() => setPage(page + 1)}
                aria-label={t('다음 스티커', 'Next stickers')}
              >
                ›
              </button>
            </div>
          </section>
        </div>
        <div className="sticker-actions">
          <button disabled={!history.length} onClick={undo}>
            <span aria-hidden="true">↶ </span>
            {t('되돌리기', 'Undo')}
          </button>
          <button disabled={!count} onClick={() => change({ ...scene, stickers: [] })}>
            {t('모두 지우기', 'Clear')}
          </button>
          <button
            disabled={!count}
            aria-pressed={party}
            onClick={() => {
              setSelected(-1);
              setParty(!party);
            }}
          >
            {party ? t('춤 멈추기', 'Stop') : t('춤추기', 'Dance')}
          </button>
          <button className="adventure-primary" disabled={count < 3} onClick={complete}>
            {t('작품 완성', 'Finish')}
          </button>
        </div>
        <div className="sticker-note" role="status">
          <span>
            {error ||
              (count >= maxStickers
                ? t('그림이 가득 찼어요. 하나를 떼면 더 붙일 수 있어요.', 'Remove a sticker to add another.')
                : saved === scene
                  ? t('작품함에 저장했어요!', 'Saved to your gallery!')
                  : count < 3
                    ? t(
                        `스티커 ${3 - count}개를 더 붙이면 완성할 수 있어요.`,
                        `Add ${3 - count} more to finish.`,
                      )
                    : t(
                        `스티커 ${count}개 · 이 기기에 자동 저장돼요.`,
                        `${count} stickers · Saved on this device.`,
                      ))}
          </span>
          <Link to="/gallery">{t('내 작품함', 'My gallery')} →</Link>
        </div>
        {ghost && (
          <div className="sticker-ghost" style={{ left: ghost.x, top: ghost.y, width: ghost.width }}>
            <StickerIcon sticker={ghost.sticker} />
          </div>
        )}
      </div>
      <RewardCelebration
        type="game_complete"
        stars={2}
        newStickers={rewards}
        open={open}
        onDismiss={() => setOpen(false)}
      />
    </AdventureFrame>
  );
}
