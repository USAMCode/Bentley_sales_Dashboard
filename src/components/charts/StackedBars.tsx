import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS, GRID, seriesTooltip } from './shared';

export interface BarSeries { key: string; name?: string; color: string }
type Row = { label: string } & Record<string, number | string>;

/** Vertical bars; several series stack, a single series draws plain bars. Totals can be printed above each bar. */
export function StackedBars({ data, series, height = 250, valueFmt = String, showTotals = true, yMax, ariaLabel }: {
  data: Row[]; series: BarSeries[]; height?: number; valueFmt?: (n: number) => string; showTotals?: boolean; yMax?: number; ariaLabel: string;
}) {
  const rows = data.map((r) => ({ ...r, total: series.reduce((s, x) => s + (Number(r[x.key]) || 0), 0) }));
  const last = series[series.length - 1];
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 18, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={44} tickFormatter={valueFmt} domain={yMax ? [0, yMax] : undefined} allowDecimals={false} />
          <Tooltip content={seriesTooltip(valueFmt, Object.fromEntries(series.map((s) => [s.key, s.name ?? s.key])), true)} cursor={{ fill: 'rgba(11,37,69,.05)' }} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name ?? s.key} stackId="a" fill={s.color} maxBarSize={44} radius={s === last ? [3, 3, 0, 0] : 0} isAnimationActive={false}>
              {showTotals && s === last && <LabelList dataKey="total" position="top" formatter={(v: number) => (v ? valueFmt(v) : '')} style={{ fontSize: 10, fill: '#2A3B4D', fontWeight: 600 }} />}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
