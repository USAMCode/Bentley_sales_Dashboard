import { Gauge } from '@/components/charts/Gauge';
import { Signal } from '@/components/common/Badges';
import { Card } from '@/components/common/Card';
import { traffic } from '@/constants';

export function HealthCard({ title, ratio, actual, target, sub }: { title: string; ratio: number; actual: string; target: string; sub: string }) {
  const t = traffic(ratio);
  return (
    <Card title={title} className="text-center">
      <Gauge ratio={ratio} size={170} />
      <div className="mt-1"><Signal level={t.level}>{t.label}</Signal></div>
      <div className="kpi__sub mt-2"><b className="num">{actual}</b> of <b className="num">{target}</b></div>
      <div className="hint">{sub}</div>
    </Card>
  );
}
