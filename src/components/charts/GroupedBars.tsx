import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS, GRID, seriesTooltip } from './shared';
import type { BarSeries } from './StackedBars';

export function GroupedBars({ data, series, height = 230, valueFmt = String, ariaLabel }: {
  data: ({ label: string } & Record<string, number | string>)[]; series: BarSeries[]; height?: number; valueFmt?: (n: number) => string; ariaLabel: string;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={3}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={52} tickFormatter={valueFmt} />
          <Tooltip content={seriesTooltip(valueFmt, Object.fromEntries(series.map((s) => [s.key, s.name ?? s.key])))} cursor={{ fill: 'rgba(11,37,69,.05)' }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11.5 }} />
          {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name ?? s.key} fill={s.color} maxBarSize={36} radius={[3, 3, 0, 0]} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
