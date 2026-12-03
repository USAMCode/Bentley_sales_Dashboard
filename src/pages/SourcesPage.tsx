import { useMemo } from 'react';
import { Donut } from '@/components/charts/Donut';
import { Dot, Legend } from '@/components/common/Badges';
import { ShareCell, StackBar } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { SOURCE_COLOR, colorAt, isFunnel } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { aggArr, conv, stageSegs, sum, type Group } from '@/utils/aggregate';
import { inr, int, pct } from '@/utils/format';

export default function SourcesPage() {
  const s = useDashboard(); const o = s.view.opps;
  const m = useMemo(() => ({ src: aggArr(o, (x) => x.source, 'count'), cust: aggArr(o, (x) => x.custType, 'value'), totFunnel: sum(o.filter(isFunnel), (x) => x.value), totVal: sum(o, (x) => x.value) }), [o]);
  const srcCols: Column<Group>[] = [
    { key: 's', header: 'Source', sort: (g) => g.key, render: (g) => <><Dot color={SOURCE_COLOR[g.key] || '#8A99AB'} /> <b>{g.key}</b></> },
    numCol('l', 'Leads', (g) => g.count, (g) => g.count), numCol('lp', 'Lead %', (g) => pct(o.length ? g.count / o.length : 0, 0), (g) => g.count),
    numCol('f', 'Funnel', (g) => g.funnelCount, (g) => g.funnelCount), numCol('lf', 'L→F %', (g) => pct(conv(g.rows).leadToFunnel, 0), (g) => conv(g.rows).leadToFunnel),
    numCol('fv', '% of funnel ₹', (g) => <ShareCell value={g.funnelValue} total={m.totFunnel} color={SOURCE_COLOR[g.key]} />, (g) => g.funnelValue),
    numCol('w', 'Won value', (g) => inr(g.wonValue), (g) => g.wonValue),
  ];
  const custCols: Column<Group>[] = [
    { key: 'c', header: 'Customer type', sort: (g) => g.key, render: (g) => <b>{g.key}</b> },
    numCol('l', 'Leads', (g) => g.count, (g) => g.count), numCol('f', 'Funnel', (g) => g.funnelCount, (g) => g.funnelCount),
    numCol('lf', 'L→F %', (g) => pct(conv(g.rows).leadToFunnel, 0), (g) => conv(g.rows).leadToFunnel),
    numCol('fv', 'Funnel value', (g) => inr(g.funnelValue), (g) => g.funnelValue),
    numCol('sf', '% of funnel ₹', (g) => <ShareCell value={g.funnelValue} total={m.totFunnel} color={colorAt(m.cust.indexOf(g))} />, (g) => g.funnelValue),
    numCol('st', '% of total ₹', (g) => <ShareCell value={g.value} total={m.totVal} color={colorAt(m.cust.indexOf(g))} />, (g) => g.value),
    { key: 'mix', header: 'Stage mix', width: 150, render: (g) => <StackBar segs={stageSegs(g.byStage)} /> },
  ];
  return (
    <>
      <KpiStrip />
      <Section><Grid cols="7-5">
        <Card title="Source effectiveness" hint="how the lead & funnel came in"><DataTable caption="Source effectiveness" columns={srcCols} rows={m.src} rowKey={(g) => g.key} /></Card>
        <Card title="Lead source mix">
          <Donut ariaLabel="Lead source mix" size={180} items={m.src.map((g) => ({ label: g.key, value: g.count, color: SOURCE_COLOR[g.key] || '#8A99AB' }))} primary={int(o.length)} secondary="leads" />
          <Legend items={m.src.map((g) => ({ label: g.key, color: SOURCE_COLOR[g.key] || '#8A99AB' }))} />
        </Card>
      </Grid></Section>
      <Section><Grid cols="7-5">
        <Card title="Customer type" hint="value & conversion by segment"><DataTable caption="Customer type" columns={custCols} rows={m.cust} rowKey={(g) => g.key} /></Card>
        <Card title="Customer mix" hint="all opportunities in view · open + won + lost">
          <Donut ariaLabel="Customer type mix by value" size={180} items={m.cust.map((g, i) => ({ label: g.key, value: g.value, color: colorAt(i) }))} primary={inr(m.totVal)} secondary="all stages" valueFmt={(n) => inr(n)} />
          <Legend items={m.cust.map((g, i) => ({ label: g.key, color: colorAt(i) }))} />
        </Card>
      </Grid></Section>
    </>
  );
}
