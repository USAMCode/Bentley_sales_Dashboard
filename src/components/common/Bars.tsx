import type { Seg } from '@/utils/aggregate';
import { shareLabel } from '@/utils/format';

/** Share-of-total cell: mini bar + percentage. */
export function ShareCell({ value, total, color = '#0E5D44', align = 'end', barWidth = 42 }: { value: number; total: number; color?: string; align?: 'start' | 'end'; barWidth?: number }) {
  const p = total ? value / total : 0;
  return (
    <div className={`flex items-center gap-[7px] ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
      <span className="inline-block h-1.5 shrink-0 overflow-hidden rounded-full bg-surface-3" style={{ width: barWidth }}>
        <i className="block h-full rounded-full" style={{ width: `${(p * 100).toFixed(1)}%`, background: color }} />
      </span>
      <span className="min-w-[30px] text-right text-xs font-semibold tabular-nums">{shareLabel(p)}</span>
    </div>
  );
}

/** Horizontal stacked bar made of coloured segments (stage mix etc.). */
export function StackBar({ segs, tall }: { segs: Seg[]; tall?: boolean }) {
  const total = segs.reduce((s, x) => s + x.value, 0);
  return (
    <div className="stackbar" style={tall ? { height: 22 } : undefined} role="img" aria-label={segs.filter((s) => s.value).map((s) => `${s.key} ${shareLabel(total ? s.value / total : 0)}`).join(', ') || 'no data'}>
      {segs.filter((s) => s.value > 0).map((s) => <div key={s.key} title={`${s.key}: ${shareLabel(s.value / total)}`} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />)}
    </div>
  );
}

export function Meter({ ratio, level, width }: { ratio: number; level?: 'green' | 'amber' | 'red'; width?: number }) {
  const color = level === 'green' ? '#2E8B57' : level === 'amber' ? '#E0A33E' : level === 'red' ? '#C9445F' : '#0E5D44';
  return (
    <div className="meter" style={width ? { width, display: 'inline-block', verticalAlign: 'middle' } : { marginTop: 10 }} role="progressbar" aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%`, background: color }} />
    </div>
  );
}

/** Heat-map cell background (white → brand green). */
export function heatColor(v: number, max: number, base: [number, number, number] = [14, 93, 68]): string {
  if (!v || !max) return 'transparent';
  const t = Math.pow(v / max, 0.7) * 0.9;
  const c = base.map((b) => Math.round(255 + (b - 255) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
