import type { ReactNode } from 'react';

export const AXIS = { fontSize: 11, fill: '#5B6B7E' } as const;
export const GRID = '#E4E8EE';

/** Consistent tooltip shell for every chart. */
export function TooltipBox({ title, rows }: { title?: ReactNode; rows: { label: ReactNode; value: ReactNode; color?: string }[] }) {
  return (
    <div className="rounded-chip border border-rule bg-white px-2.5 py-2 text-xs shadow-pop">
      {title && <div className="mb-1 font-semibold">{title}</div>}
      {rows.map((r, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-3">{r.color && <span className="dot" style={{ background: r.color }} />}{r.label}</span>
          <b className="num">{r.value}</b>
        </div>
      ))}
    </div>
  );
}

interface TipPayload { name?: string | number; dataKey?: string | number; value?: number | string; color?: string; fill?: string; payload?: Record<string, unknown> }
/** Recharts tooltip content: lists non-zero series with a formatted value. */
export const seriesTooltip = (fmt: (n: number) => string, names?: Record<string, string>, showTotal = false) =>
  function SeriesTooltip({ active, payload, label }: { active?: boolean; payload?: TipPayload[]; label?: string | number }) {
    if (!active || !payload?.length) return null;
    const rows = payload.filter((p) => typeof p.value === 'number' && p.value !== 0 && p.dataKey !== 'total');
    const total = rows.reduce((s, r) => s + (r.value as number), 0);
    return <TooltipBox title={label} rows={[...rows.map((p) => ({ label: names?.[String(p.dataKey)] ?? p.name, value: fmt(p.value as number), color: p.color || p.fill })), ...(showTotal && rows.length > 1 ? [{ label: 'Total', value: fmt(total) }] : [])]} />;
  };
