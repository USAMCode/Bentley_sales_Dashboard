import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS, GRID, seriesTooltip } from './shared';
import type { BarSeries } from './StackedBars';

export function TrendLines({ data, series, height = 250, ariaLabel }: { data: ({ label: string } & Record<string, number | string>)[]; series: BarSeries[]; height?: number; ariaLabel: string }) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={34} allowDecimals={false} />
          <Tooltip content={seriesTooltip((n) => String(Math.round(n)), Object.fromEntries(series.map((s) => [s.key, s.name ?? s.key])))} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11.5 }} />
          {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name ?? s.key} stroke={s.color} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
