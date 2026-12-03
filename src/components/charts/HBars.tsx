import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS, seriesTooltip } from './shared';
import type { Seg } from '@/utils/aggregate';

export interface HBarRow { label: string; value: number; color?: string; segments?: Seg[] }

/** Horizontal bars: one coloured bar per row, or stacked segments when rows carry `segments`. */
export function HBars({ rows, labelWidth = 120, rowHeight = 28, valueFmt = String, color = '#0E5D44', ariaLabel }: {
  rows: HBarRow[]; labelWidth?: number; rowHeight?: number; valueFmt?: (n: number) => string; color?: string; ariaLabel: string;
}) {
  const stacked = rows.some((r) => r.segments);
  const keys = stacked ? [...new Set(rows.flatMap((r) => r.segments!.map((s) => s.key)))] : [];
  const colors = Object.fromEntries(rows.flatMap((r) => (r.segments ?? []).map((s) => [s.key, s.color])));
  const data = rows.map((r) => ({ label: r.label, value: r.value, ...Object.fromEntries((r.segments ?? []).map((s) => [s.key, s.value])) }));
  return (
    <div role="img" aria-label={ariaLabel} style={{ height: rows.length * rowHeight + 24 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 2, right: stacked ? 8 : 56, left: 0, bottom: 0 }} barCategoryGap={5}>
          <XAxis type="number" hide domain={[0, 'dataMax']} />
          <YAxis type="category" dataKey="label" width={labelWidth} tick={{ ...AXIS, fill: '#2A3B4D' }} tickLine={false} axisLine={false} interval={0} />
          <Tooltip content={seriesTooltip(valueFmt, undefined, stacked)} cursor={{ fill: 'rgba(11,37,69,.05)' }} />
          {stacked
            ? keys.map((k) => <Bar key={k} dataKey={k} stackId="a" fill={colors[k]} isAnimationActive={false} />)
            : (
              <Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={false}>
                {rows.map((r, i) => <Cell key={i} fill={r.color ?? color} />)}
                <LabelList dataKey="value" position="right" formatter={valueFmt} style={{ fontSize: 11, fill: '#2A3B4D', fontWeight: 600 }} />
              </Bar>
            )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
