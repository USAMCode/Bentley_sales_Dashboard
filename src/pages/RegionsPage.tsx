import { useMemo } from 'react';
import { Donut } from '@/components/charts/Donut';
import { HBars } from '@/components/charts/HBars';
import { Legend, Muted } from '@/components/common/Badges';
import { ShareCell } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { LeadRegister } from '@/components/dashboard/LeadRegister';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { colorAt, isOpenFunnel } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { aggArr, conv, stageSegs, sum } from '@/utils/aggregate';
import { inr, pct } from '@/utils/format';

const topOf = (rec: Record<string, number>) => Object.entries(rec).sort((a, b) => b[1] - a[1])[0];

export default function RegionsPage() {
  const s = useDashboard(); const o = s.view.opps;
  const m = useMemo(() => {
    const open = o.filter(isOpenFunnel); const total = sum(open, (x) => x.value);
    const ofAgg = aggArr(open, (x) => x.region, 'value');
    const rows = aggArr(o, (x) => x.region, 'value').map((g) => {
      const fr = g.rows.filter(isOpenFunnel); const fp: Record<string, number> = {}; const reps: Record<string, number> = {};
      fr.forEach((x) => (fp[x.product] = (fp[x.product] || 0) + x.value)); g.rows.forEach((x) => (reps[x.rep] = (reps[x.rep] || 0) + x.value));
      const fv = sum(fr, (x) => x.value);
      return { key: g.key, leads: g.count, funnel: fr.length, l2f: conv(g.rows).leadToFunnel, fv, topProd: topOf(fp), topPct: fv && topOf(fp) ? topOf(fp)[1] / fv : 0, topRep: topOf(reps)?.[0] };
    });
    return { open, total, ofAgg, rows };
  }, [o]);

  const cols: Column<(typeof m.rows)[number]>[] = [
    { key: 'r', header: 'Region', sort: (r) => r.key, render: (r) => <b>{r.key}</b>, footer: 'Total' },
    numCol('l', 'Leads', (r) => r.leads, (r) => r.leads, o.length), numCol('f', 'Funnel', (r) => r.funnel, (r) => r.funnel, m.open.length),
    numCol('lf', 'L→F %', (r) => pct(r.l2f, 0), (r) => r.l2f),
    numCol('v', 'Funnel value', (r) => <b>{inr(r.fv)}</b>, (r) => r.fv, inr(m.total)),
    numCol('s', '% of total funnel', (r) => <ShareCell value={r.fv} total={m.total} color={colorAt(0)} />, (r) => r.fv, '100%'),
    { key: 'p', header: 'Top funnel product', render: (r) => (r.topProd ? <>{r.topProd[0]} <span className="muted">({pct(r.topPct, 0)})</span></> : <Muted />) },
    { key: 'rep', header: 'Top rep', render: (r) => r.topRep ?? <Muted /> },
  ];
  return (
    <>
      <KpiStrip />
      <Section><Grid cols="7-5">
        <Card title="Regions by value" hint="open funnel · stacked by stage">
          <HBars ariaLabel="Open funnel value by region" labelWidth={110} valueFmt={(n) => inr(n)} rows={m.ofAgg.map((g) => ({ label: g.key, value: g.value, segments: stageSegs(g.byStage) }))} />
        </Card>
        <Card title="Region share" hint="open funnel">
          <Donut ariaLabel="Region share of open funnel" size={180} items={m.ofAgg.map((g, i) => ({ label: g.key, value: g.value, color: colorAt(i) }))} primary={inr(m.total)} secondary={`${m.ofAgg.length} regions`} valueFmt={(n) => inr(n)} />
          <Legend items={m.ofAgg.map((g, i) => ({ label: g.key, color: colorAt(i), extra: <span className="muted num">{pct(g.value / (m.total || 1), 0)}</span> }))} />
        </Card>
      </Grid></Section>
      <Card className="section" title="Region detail" hint="funnel value = open funnel · strongest funnel product per region">
        <DataTable caption="Region detail" columns={cols} rows={m.rows} rowKey={(r) => r.key} dense={false} />
      </Card>
      <LeadRegister title="Region lead register" />
    </>
  );
}
