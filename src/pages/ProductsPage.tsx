import { useMemo } from 'react';
import { Donut } from '@/components/charts/Donut';
import { HBars } from '@/components/charts/HBars';
import { Dot, Legend } from '@/components/common/Badges';
import { ShareCell, StackBar } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { CAT_COLOR, isFunnel, isWon } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { aggArr, conv, stageSegs, sum, type Group } from '@/utils/aggregate';
import { inr, pct, truncate } from '@/utils/format';

export default function ProductsPage() {
  const s = useDashboard(); const o = s.view.opps; const cats = s.data.cats;
  const m = useMemo(() => ({
    catAgg: aggArr(o, (x) => x.cat, 'value'), prodAll: aggArr(o, (x) => x.product, 'value'),
    total: sum(o, (x) => x.value), totalFunnel: sum(o.filter(isFunnel), (x) => x.value),
  }), [o]);

  const cols: Column<Group>[] = [
    { key: 'p', header: 'Product', sort: (g) => g.key, render: (g) => <b>{g.key}</b> },
    { key: 'c', header: 'Category', sort: (g) => g.rows[0].cat, render: (g) => <><Dot color={CAT_COLOR[g.rows[0].cat]} /> {g.rows[0].cat}</> },
    numCol('l', 'Leads', (g) => g.count, (g) => g.count), numCol('f', 'Funnel', (g) => g.funnelCount, (g) => g.funnelCount),
    numCol('lf', 'L→F %', (g) => pct(conv(g.rows).leadToFunnel, 0), (g) => conv(g.rows).leadToFunnel),
    numCol('v', 'Total value', (g) => inr(g.value), (g) => g.value),
    numCol('sv', '% of total ₹', (g) => <ShareCell value={g.value} total={m.total} color={CAT_COLOR[g.rows[0].cat]} />, (g) => g.value),
    numCol('sf', '% of funnel ₹', (g) => <ShareCell value={g.funnelValue} total={m.totalFunnel} color={CAT_COLOR[g.rows[0].cat]} />, (g) => g.funnelValue),
    { key: 'mix', header: 'Stage mix', width: 140, render: (g) => <StackBar segs={stageSegs(g.byStage)} /> },
  ];

  return (
    <>
      <KpiStrip />
      <Section><Grid cols="7-5">
        <Card title="Value by category" hint="stacked by stage">
          <HBars ariaLabel="Opportunity value by category, stacked by stage" labelWidth={120} valueFmt={(n) => inr(n)} rows={m.catAgg.map((g) => ({ label: g.key, value: g.value, segments: stageSegs(g.byStage) }))} />
        </Card>
        <Card title="Category share" hint="all opportunities in view · open + won + lost">
          <Donut ariaLabel="Category share of value" size={180} items={m.catAgg.map((g) => ({ label: g.key, value: g.value, color: CAT_COLOR[g.key] }))} primary={inr(m.total)} secondary="all stages" valueFmt={(n) => inr(n)} />
          <Legend items={m.catAgg.map((g) => ({ label: g.key, color: CAT_COLOR[g.key], extra: <span className="muted num">{pct(g.value / (m.total || 1), 0)}</span> }))} />
        </Card>
      </Grid></Section>

      <Section><Grid cols={2}>
        {cats.map((c) => {
          const items = o.filter((x) => x.cat === c); const ca = conv(items); const prods = aggArr(items, (x) => x.product, 'value');
          const catFunnel = sum(items.filter(isFunnel), (x) => x.value); const catVal = sum(items, (x) => x.value);
          return (
            <Card key={c} title={<><Dot color={CAT_COLOR[c]} /> {c}</>} hint={`${items.length} leads · ${inr(catVal)} · ${pct(m.total ? catVal / m.total : 0, 0)} of total`}>
              <div className="mb-2.5 flex flex-wrap gap-[22px]">
                <div><div className="minicell__l">Funnel</div><div className="num font-semibold">{inr(catFunnel)}</div><div className="text-[11px] text-ink-4">{pct(m.totalFunnel ? catFunnel / m.totalFunnel : 0, 0)} of total funnel</div></div>
                <div><div className="minicell__l">L→F</div><div className="num font-semibold">{pct(ca.leadToFunnel, 0)}</div></div>
                <div><div className="minicell__l">Won</div><div className="num font-semibold text-pos-ink">{inr(sum(items.filter(isWon), (x) => x.value))}</div></div>
              </div>
              {prods.length ? <HBars ariaLabel={`${c} products by value`} rowHeight={26} labelWidth={150} color={CAT_COLOR[c]} valueFmt={(n) => inr(n)} rows={prods.slice(0, 8).map((g) => ({ label: truncate(g.key, 20), value: g.value }))} /> : <div className="muted py-4">No opportunities in this category.</div>}
              <div className="hint mt-1.5">Bars show each product's value within {c}.</div>
            </Card>
          );
        })}
      </Grid></Section>

      <Card className="section" title="All products" hint="sorted by total value · share of total & total funnel">
        <DataTable caption="All products" columns={cols} rows={m.prodAll} rowKey={(g) => g.key} maxHeight={520} defaultSort={{ key: 'v', dir: 'desc' }} />
      </Card>
    </>
  );
}
