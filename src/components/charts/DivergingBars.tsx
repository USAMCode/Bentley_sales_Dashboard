import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS, GRID, TooltipBox } from './shared';
import { inr, signedInr } from '@/utils/format';

export interface MovementRow { label: string; added: number; lost: number; hold: number }

/** Funnel movement: added (up, green), lost + on-hold (down, red / pink) and a net line. */
export function DivergingBars({ rows, height = 290, ariaLabel }: { rows: MovementRow[]; height?: number; ariaLabel: string }) {
  const data = rows.map((r) => ({ ...r, lostNeg: -r.lost, holdNeg: -r.hold, net: r.added - r.lost - r.hold }));
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} stackOffset="sign" margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => inr(v, { symbol: false })} />
          <ReferenceLine y={0} stroke="#8A99AB" />
          <Tooltip content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload as (typeof data)[number];
            return <TooltipBox title={label} rows={[{ label: 'Funnel added', value: inr(d.added), color: '#2E8B57' }, { label: 'Lost', value: inr(d.lost), color: '#C9445F' }, { label: 'On hold', value: inr(d.hold), color: '#E3A6B4' }, { label: 'Net', value: signedInr(d.net), color: '#0B2545' }]} />;
          }} />
          <Bar dataKey="added" stackId="m" fill="#2E8B57" maxBarSize={40} isAnimationActive={false} />
          <Bar dataKey="lostNeg" stackId="m" fill="#C9445F" maxBarSize={40} isAnimationActive={false} />
          <Bar dataKey="holdNeg" stackId="m" fill="#E3A6B4" maxBarSize={40} isAnimationActive={false} />
          <Line dataKey="net" stroke="#0B2545" strokeWidth={2} dot={{ r: 3, fill: '#0B2545' }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
