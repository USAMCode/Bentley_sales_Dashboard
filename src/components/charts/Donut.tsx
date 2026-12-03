import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { TooltipBox } from './shared';
import { shareLabel } from '@/utils/format';

export interface DonutItem { label: string; value: number; color: string }

export function Donut({ items, size = 170, primary, secondary, valueFmt = String, ariaLabel }: {
  items: DonutItem[]; size?: number; primary: string; secondary: string; valueFmt?: (n: number) => string; ariaLabel: string;
}) {
  const total = items.reduce((s, i) => s + i.value, 0);
  return (
    <div className="relative mx-auto shrink-0" style={{ width: size, height: size }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={items.filter((i) => i.value > 0)} dataKey="value" nameKey="label" innerRadius="64%" outerRadius="100%" paddingAngle={1} stroke="none" isAnimationActive={false}>
            {items.filter((i) => i.value > 0).map((i) => <Cell key={i.label} fill={i.color} />)}
          </Pie>
          <Tooltip content={({ active, payload }) => active && payload?.length
            ? <TooltipBox rows={[{ label: payload[0].name, value: `${valueFmt(payload[0].value as number)} · ${shareLabel(total ? (payload[0].value as number) / total : 0)}`, color: payload[0].payload.color }]} /> : null} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <b className="num text-[15px]">{primary}</b><span className="text-[10.5px] text-ink-4">{secondary}</span>
      </div>
    </div>
  );
}
