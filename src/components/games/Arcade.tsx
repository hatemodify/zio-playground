import type { ReactNode } from 'react';
import { useSettingsStore } from '@/stores/settings-store';

export function ArcadeArt({ name, label = '' }: { name: string; label?: string }) {
  return <img className="arcade-art" src={`/assets/toys/arcade/${name}.webp`} alt={label} draggable={false} />;
}

export function Hearts({ count, label }: { count: number; label?: string }) {
  const en = useSettingsStore((s) => s.language === 'en');
  return (
    <span
      className="arcade-hearts"
      role="img"
      aria-label={label ?? (en ? `${count} hearts left` : `남은 하트 ${count}개`)}
    >
      {[0, 1, 2].map((i) => (
        <img alt="" key={i} src="/assets/toys/fluent/red-heart.png" data-empty={i >= count} />
      ))}
    </span>
  );
}

type Run = {
  stage: number;
  score: number;
  hearts: number;
  distance: number;
  finish: number;
  phase: 'ready' | 'running' | 'paused' | 'won' | 'lost';
};

export function RunHud({ stats, children }: { stats: Run; children?: ReactNode }) {
  const en = useSettingsStore((s) => s.language === 'en');
  return (
    <div className="arcade-hud">
      <b className="arcade-stage">
        {en ? 'Stage' : '구간'} {stats.stage} / 3
      </b>
      <span className="arcade-score">
        <ArcadeArt name="sunstar" />
        {stats.score.toLocaleString()}
        {en ? ' pts' : '점'}
      </span>
      <Hearts count={stats.hearts} />
      {children}
    </div>
  );
}

export function RunProgress({ stats, best }: { stats: Run; best: number }) {
  const en = useSettingsStore((s) => s.language === 'en');
  return (
    <div className="run-progress">
      <span>
        {stats.distance} / {stats.finish} m
      </span>
      <progress value={stats.distance} max={stats.finish} aria-label={en ? 'Distance' : '달린 거리'} />
      <span>
        {en ? 'Best' : '최고 기록'} {best.toLocaleString()}
      </span>
    </div>
  );
}

export function RunOverlay({ phase, countdown }: { phase: Run['phase']; countdown: number | null }) {
  const en = useSettingsStore((s) => s.language === 'en');
  if (countdown === null && (phase === 'ready' || phase === 'running')) return null;
  return (
    <div className="run-overlay">
      <strong>
        {countdown ??
          (phase === 'won'
            ? en
              ? 'Finish!'
              : '완주 성공!'
            : phase === 'lost'
              ? en
                ? 'Try again!'
                : '다시 도전!'
              : en
                ? 'Paused'
                : '잠깐 쉬는 중')}
      </strong>
    </div>
  );
}

export function PlayKeys({ actions }: { actions: { label: string; run: () => void; disabled?: boolean }[] }) {
  return (
    <div className="play-keys">
      {actions.map(({ label, run, disabled }) => (
        <button
          key={label}
          type="button"
          disabled={disabled}
          onPointerDown={(e) => {
            if (e.button === 0) run();
          }}
          onClick={(e) => {
            if (e.detail === 0) run();
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function ArcadeTips({ steps }: { steps: [string, string][] }) {
  const en = useSettingsStore((s) => s.language === 'en');
  return (
    <section className="arcade-tips">
      <h2>{en ? 'How to play' : '이렇게 놀아요'}</h2>
      {steps.map(([name, text]) => (
        <div key={name}>
          <ArcadeArt name={name} />
          <span>{text}</span>
        </div>
      ))}
    </section>
  );
}
