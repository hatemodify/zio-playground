import type { KeyboardEvent, PointerEventHandler, Ref } from 'react';
import { backgroundUrl, stickerCatalog, type PlaygroundScene, type Sticker } from '@/data/playground';
import { useSettingsStore } from '@/stores/settings-store';

interface Editor {
  board: Ref<HTMLDivElement>;
  selected: number;
  dancing: boolean;
  select: (index: number) => void;
  startDrag: (index: number) => PointerEventHandler<HTMLButtonElement>;
  keyDown: (e: KeyboardEvent, index: number) => void;
}

export function StickerIcon({ sticker }: { sticker: Sticker }) {
  return (
    <img
      src={stickerCatalog.get(sticker.id)!.src}
      alt=""
      draggable={false}
      style={{ transform: `rotate(${sticker.angle}deg) scaleX(${sticker.flipped ? -1 : 1})` }}
    />
  );
}

/** The editor and gallery use the same 5:3 coordinate system, including on phones. */
export function StickerPicture({ scene, editor }: { scene: PlaygroundScene; editor?: Editor }) {
  const en = useSettingsStore((s) => s.language === 'en');
  const background = backgroundUrl(scene.theme);
  return (
    <div
      ref={editor?.board}
      className="sticker-picture"
      role={editor ? 'group' : 'img'}
      data-i18n-ignore
      aria-label={en ? 'My sticker picture' : '내 상상 마을'}
      data-landscape={scene.theme}
      onClick={
        editor
          ? (event) => {
              if (event.target === event.currentTarget) editor.select(-1);
            }
          : undefined
      }
    >
      {background && <img className="sticker-landscape" draggable={false} src={background} alt="" />}
      {scene.stickers.map((sticker, index) => {
        const item = stickerCatalog.get(sticker.id)!;
        const style = { left: sticker.x + '%', top: sticker.y + '%', width: sticker.size + '%' };
        const icon = <StickerIcon sticker={sticker} />;
        if (!editor)
          return (
            <div className="placed-sticker" key={index} style={style}>
              {icon}
            </div>
          );
        return (
          <button
            key={index}
            className="placed-sticker"
            style={style}
            aria-pressed={editor.selected === index}
            aria-label={en ? `${item.english} sticker ${index + 1}` : `${item.name} 스티커 ${index + 1}`}
            onPointerDown={editor.startDrag(index)}
            onClick={() => editor.select(index)}
            onKeyDown={(e) => editor.keyDown(e, index)}
          >
            <span
              className={editor.dancing ? 'animate-float' : ''}
              style={{ animationDelay: index * -0.2 + 's' }}
            >
              {icon}
            </span>
          </button>
        );
      })}
    </div>
  );
}
