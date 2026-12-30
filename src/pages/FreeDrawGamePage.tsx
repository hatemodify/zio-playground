import { picturePath } from '@/data/picture-content';
import { readArt, saveArt } from '@/lib/gallery';
import { useSettingsStore } from '@/stores/settings-store';
import { useRef, useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '@/components/ui/Button';
import { RewardCelebration, UndoRedoControls } from '@/components/features';
import { useGamificationStore } from '@/stores/gamification-store';
import { useSound } from '@/hooks/use-sound';
import { useElementSize } from '@/hooks/use-element-size';
import { useStrokeHistory, type DrawStroke } from '@/hooks/use-stroke-history';
import type { Point } from '@/types/canvas';
import { cn } from '@/lib/cn';

const COLORS = [
  { name: '빨강', value: '#FF6B6B' },
  { name: '주황', value: '#FF9F43' },
  { name: '노랑', value: '#FFD93D' },
  { name: '초록', value: '#2ED573' },
  { name: '파랑', value: '#4A90D9' },
  { name: '보라', value: '#A29BFE' },
  { name: '분홍', value: '#FF9FF3' },
  { name: '갈색', value: '#8B6F5E' },
  { name: '검정', value: '#2D3436' },
  { name: '흰색', value: '#FFFFFF' },
];

const STAMPS = [{ id: 'cat', name: '고양이' }, { id: 'butterfly', name: '나비' }, { id: 'turtle', name: '거북이' }, { id: 'rocket', name: '로켓' }, { id: 'sunflower', name: '해바라기' }, { id: 'rainbow', name: '무지개' }] as const;

const BRUSH_SIZES = [4, 8, 16, 24];

/** Backing-store pixels per CSS pixel, and a ceiling so huge screens stay sane. */
const RESOLUTION = 2;
const MAX_BACKING = 2400;

export default function FreeDrawGamePage() {
  const navigate = useNavigate();
  const en = useSettingsStore(s=>s.language==='en');
  const [notice,setNotice] = useState('');
  const [background,setBackground] = useState<HTMLImageElement | null>(null);
  const [loading,setLoading] = useState(!!new URLSearchParams(location.search).get('art'));
  useEffect(()=>{
    const id = new URLSearchParams(location.search).get('art');
    if (!id) return;
    let active = true;
    void readArt(id).then(async item=>{
      if (!item || item.kind === 'color' || item.kind === 'stickers') throw new Error();
      const img = new Image();
      img.src = item.image;
      await img.decode();
      if (active) setBackground(img);
    }).catch(()=>{if(active) setNotice(en?'Unable to open picture':'작품을 열 수 없어요.');})
      .finally(()=>{if(active) setLoading(false);});
    return ()=>{ active=false; };
  },[en]);
  const { play } = useSound();
  const { completeGame } = useGamificationStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runId = useRef(crypto.randomUUID());
  const [earnedStickers, setEarnedStickers] = useState<string[]>([]);
  const strokeRef = useRef<DrawStroke | null>(null);
  const { ref: stageRef, size: stage } = useElementSize<HTMLDivElement>();

  const [selectedColor, setSelectedColor] = useState(COLORS[4].value);
  const [brushSize, setBrushSize] = useState(8);
  const [showReward, setShowReward] = useState(false);
  const [stamp, setStamp] = useState<string | null>(null);
  const [stampImages, setStampImages] = useState<Record<string, HTMLImageElement>>({});
  useEffect(() => {
    let active = true;
    STAMPS.forEach(({ id }) => {
      const image = new Image(); image.src = picturePath(id);
      image.decode().then(() => { if (active) setStampImages((old) => ({ ...old, [id]: image })); }).catch(() => {});
    });
    return () => { active = false; };
  }, []);

  // The canvas takes the whole stage — every pixel the toolbars don't need.
  const displayWidth = Math.max(0, Math.floor(stage.width));
  const displayHeight = Math.max(0, Math.floor(stage.height));
  const factor = Math.min(
    RESOLUTION,
    MAX_BACKING / Math.max(displayWidth, displayHeight, 1),
  );
  const backingWidth = Math.round(displayWidth * factor);
  const backingHeight = Math.round(displayHeight * factor);

  const drawBase = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    if (background) {
      const scale = Math.min(width / background.width, height / background.height);
      const w = background.width*scale, h = background.height*scale;
      ctx.drawImage(background,(width-w)/2,(height-h)/2,w,h);
    }
  }, [background]);

  const { canUndo, canRedo, preview, commit, undo, redo, reset, repaint } = useStrokeHistory({
    canvasRef,
    drawBase,
  });

  // Resize the backing store to match the stage, then replay the strokes into it.
  // Vector history means a resize costs nothing — the drawing is never lost.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || backingWidth === 0 || backingHeight === 0) return;
    canvas.width = backingWidth;
    canvas.height = backingHeight;
    repaint();
  }, [backingWidth, backingHeight, repaint, background]);

  const getPoint = useCallback((e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0,
      y: rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0,
    };
  }, []);

  const startDraw = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (showReward || loading) return;
    setNotice('');
    if (stamp && stampImages[stamp]) {
      commit({ color: selectedColor, stamp: stampImages[stamp], widthRatio: Math.min(displayWidth, displayHeight) * 0.26 / displayWidth, points: [getPoint(e)] });
      play('drag_drop'); return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    strokeRef.current = {
      color: selectedColor,
      // Keep the brush visually `brushSize` px wide whatever the canvas measures.
      widthRatio: displayWidth > 0 ? brushSize / displayWidth : 0,
      points: [getPoint(e)],
    };
    preview(strokeRef.current);
  }, [getPoint, preview, selectedColor, brushSize, displayWidth, displayHeight, stamp, stampImages, commit, play, showReward, loading]);

  const draw = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = strokeRef.current;
    if (!stroke) return;
    stroke.points.push(getPoint(e));
    preview(stroke);
  }, [getPoint, preview]);

  const endDraw = useCallback(() => {
    const stroke = strokeRef.current;
    strokeRef.current = null;
    if (stroke) commit(stroke);
  }, [commit]);

  const [saving,setSaving] = useState(false);
  async function storePicture(complete: boolean) {
    if (saving || !canvasRef.current) return;
    setSaving(true);
    try {
      await saveArt({ kind:'draw', image:canvasRef.current.toDataURL('image/png') });
      setNotice(en ? 'Saved' : '저장했어요!');
      if (complete) handleComplete();
    } catch { setNotice(en ? 'Save failed. Check storage.' : '저장하지 못했어요. 저장 공간을 확인해 주세요.'); }
    finally { setSaving(false); }
  }
  const handleComplete = useCallback(() => {
    play('confetti');
    setEarnedStickers(completeGame({
      runId: runId.current,
      gameId: 'free-draw',
      category: 'play',
      score: 1,
      stars: 2,
      completedAt: new Date().toISOString(),
      duration: 0,
    }));
    setShowReward(true);
  }, [play, completeGame]);

  const handleDismissReward = useCallback(() => {
    setShowReward(false);
    navigate('/games');
  }, [navigate]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-2 pt-2">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h1 className="toy-title text-xl font-bold text-games">자유 그리기</h1>
        <div className="flex items-center gap-2">
          <UndoRedoControls canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} />
          <Button variant="ghost" size="sm" onClick={() => navigate('/games')}>
            돌아가기
          </Button>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 overflow-x-auto rounded-2xl bg-white p-2" role="group" aria-label="그리기 도구">
        <button className="shrink-0 rounded-xl px-3 py-2 text-sm font-bold text-teal-700" aria-pressed={!stamp} onClick={() => setStamp(null)}>연필 ✎</button>
        {STAMPS.map((item) => <button key={item.id} disabled={!stampImages[item.id]} aria-label={`${item.name} 스탬프`} aria-pressed={stamp === item.id} onClick={() => setStamp(item.id)} className={`shrink-0 rounded-xl border-2 p-1 ${stamp === item.id ? 'border-teal-500 bg-teal-50' : 'border-transparent'}`}><img src={picturePath(item.id)} alt="" className="h-9 w-9" /></button>)}
        <span className="shrink-0 text-xs text-slate-500">{stamp ? '도화지를 톡 눌러요!' : '그림 스탬프도 찍어봐요'}</span>
      </div>
      {/* Canvas — fills every pixel the toolbars leave behind */}
      <div ref={stageRef} className="min-h-0 flex-1">
        {/* Always mounted: the init effect needs the element, and unmounting on a
            transient 0-size measurement would wipe the drawing. */}
        <canvas
          ref={canvasRef}
          className="cursor-crosshair rounded-2xl bg-white shadow-card"
          style={{ width: displayWidth, height: displayHeight, touchAction: 'none' }}
          onPointerDown={startDraw}
          onPointerMove={draw}
          onPointerUp={endDraw}
          onPointerCancel={endDraw}
        />
      </div>

      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-2">
        {notice && <p role="status" className="text-center text-sm">{notice}</p>}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {COLORS.map((color) => (
            <button
              key={color.value}
              className={cn(
                'h-8 w-8 rounded-full border-2 transition-transform touch-manipulation',
                selectedColor === color.value ? 'scale-125 border-text-dark' : 'border-gray-200',
              )}
              style={{ backgroundColor: color.value }}
              onClick={() => { setSelectedColor(color.value); setStamp(null); }}
              aria-label={color.name}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {BRUSH_SIZES.map((size) => (
            <button
              key={size}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full transition-all touch-manipulation',
                brushSize === size ? 'bg-primary/20 ring-2 ring-primary' : 'bg-gray-100',
              )}
              onClick={() => setBrushSize(size)}
              aria-label={`브러시 ${size}px`}
            >
              <div className="rounded-full bg-text-dark" style={{ width: size, height: size }} />
            </button>
          ))}

          <Button variant="secondary" size="sm" onClick={()=>{setBackground(null); reset(); setNotice('');}}>
            지우기
          </Button>
          {canUndo && <button className="text-sm font-bold text-teal-800" disabled={saving} onClick={()=>storePicture(false)}>{en ? 'Save' : '저장'}</button>}
          {canUndo && (
            <Button variant="primary" size="sm" disabled={saving} onClick={()=>storePicture(true)}>
              완성!
            </Button>
          )}
        </div>
      </div>

      {showReward && (
        <RewardCelebration
          type="game_complete"
          newStickers={earnedStickers}
          stars={2}
          message="멋진 그림이에요!"
          open={showReward}
          onDismiss={handleDismissReward}
        />
      )}
    </div>
  );
}
