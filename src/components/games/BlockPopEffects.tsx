import type { CSSProperties } from 'react';
import type { findLines } from '@/lib/block-pop';

interface BlockPopEffectsProps {
  size: number;
  clear: ReturnType<typeof findLines>;
}

export default function BlockPopEffects({ size, clear }: Readonly<BlockPopEffectsProps>) {
  const pitch = 100 / size;
  const pieces = clear.cells.flatMap(({ index, color }) => {
    const x = index % size;
    const y = Math.floor(index / size);
    const step = Math.min(clear.rows.includes(y) ? x : size, clear.columns.includes(x) ? y : size);
    const tileStyle = {
      left: x * pitch + '%', top: y * pitch + '%', '--beat': step * 24 + 'ms',
    } as CSSProperties;
    const sparks = [0, 1, 2, 3].map((i) => {
      const angle = i * Math.PI / 2 + index * .53;
      return <span key={i} className={`bp-spark bp-${color}`} style={{
        left: (x + .5) * pitch + '%', top: (y + .5) * pitch + '%',
        '--beat': step * 24 + 50 + 'ms',
        '--dx': Math.cos(angle) * (21 + (i % 2) * 11) + 'px',
        '--dy': Math.sin(angle) * (21 + (i % 2) * 11) + 'px',
      } as CSSProperties}>✦</span>;
    });
    return [<span key={`cell-${index}`} className={`bp-burst bp-${color}`} style={tileStyle} />,
      <span key={`sparks-${index}`}>{sparks}</span>];
  });

  return (
    <div className={`bp-effects${clear.count > 1 ? ' bp-cross' : ''}`} aria-hidden="true">
      {clear.rows.map((row) => <i key={row} className="bp-beam" style={{ top: row * pitch + '%' }} />)}
      {clear.columns.map((column) => <i key={column} className="bp-beam bp-beam-vertical" style={{ left: column * pitch + '%' }} />)}
      {pieces}
    </div>
  );
}
