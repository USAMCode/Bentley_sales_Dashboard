import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis, Cell } from 'recharts';
import { AXIS, GRID, TooltipBox } from './shared';
import { inr, pct } from '@/utils/format';

export interface BubblePoint { label: string; leads: number; l2f: number; value: number; color: string }

/** Which products convert best: x = leads, y = lead→funnel %, bubble = funnel value. */
export function BubbleScatter({ points, height = 320, ariaLabel }: { points: BubblePoint[]; height?: number; ariaLabel: string }) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 10, right: 16, left: 0, bottom: 18 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis type="number" dataKey="leads" name="Leads" tick={AXIS} tickLine={false} allowDecimals={false} label={{ value: 'Leads generated', position: 'insideBottom', offset: -10, fontSize: 11, fill: '#5B6B7E' }} />
          <YAxis type="number" dataKey="l2f" name="Lead→funnel" domain={[0, 0.8]} tick={AXIS} tickLine={false} width={42} tickFormatter={(v: number) => pct(v, 0)} />
          <ZAxis type="number" dataKey="value" range={[60, 600]} />
          <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as BubblePoint;
            return <TooltipBox title={p.label} rows={[{ label: 'Leads', value: p.leads }, { label: 'Lead → funnel', value: pct(p.l2f, 0) }, { label: 'Value', value: inr(p.value) }]} />;
          }} />
          <Scatter data={points} isAnimationActive={false}>{points.map((p, i) => <Cell key={i} fill={p.color} fillOpacity={0.7} stroke={p.color} />)}</Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
