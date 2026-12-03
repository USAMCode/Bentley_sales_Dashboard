import type { CSSProperties, ReactNode } from 'react';

export function KpiCard({ label, value, sub, variant, valueStyle, valueClass = '', children }: {
  label: ReactNode; value: ReactNode; sub?: ReactNode; variant?: 'brand' | 'navy'; valueStyle?: CSSProperties; valueClass?: string; children?: ReactNode;
}) {
  return (
    <div className={`kpi ${variant ? `kpi--${variant}` : ''}`}>
      <div className="kpi__label">{label}</div>
      <div className={`kpi__value num ${valueClass}`} style={valueStyle}>{value}</div>
      {sub && <div className="kpi__sub">{sub}</div>}
      {children}
    </div>
  );
}

export function MiniGrid({ cells, className = '' }: { cells: { value: ReactNode; label: ReactNode; color?: string }[]; className?: string }) {
  return (
    <div className={`minigrid ${className}`}>
      {cells.map((c, i) => (
        <div className="minicell" key={i}>
          <div className="minicell__v num" style={c.color ? { color: c.color } : undefined}>{c.value}</div>
          <div className="minicell__l">{c.label}</div>
        </div>
      ))}
    </div>
  );
}
