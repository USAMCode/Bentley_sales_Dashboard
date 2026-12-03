import { useMemo } from 'react';
import { Donut } from '@/components/charts/Donut';
import { HBars } from '@/components/charts/HBars';
import { StackedBars } from '@/components/charts/StackedBars';
import { Dot, Legend, Muted } from '@/components/common/Badges';
import { heatColor, ShareCell, StackBar } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { LeadRegister } from '@/components/dashboard/LeadRegister';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { CAT_COLOR, isFunnel } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { aggArr, conv, countBy, monthsRange, stageSegs, sum, uniq, type Group } from '@/utils/aggregate';
import { inRange, monthKeyOf, monthLabel } from '@/utils/dates';
import { inr, int, pct } from '@/utils/format';

export default function LeadsPage() {
  const s = useDashboard();
  const m = useMemo(() => {
    const o = s.view.opps; const win = s.view.win;
    const months = monthsRange(o);
    const cats = s.data.cats;
    const monthData = months.map((mk) => ({ label: monthLabel(mk), ...Object.fromEntries(cats.map((c) => [c, o.filter((x) => monthKeyOf(x.leadDate) === mk && x.cat === c).length])) })) as ({ label: string } & Record<string, number | string>)[];
    const byYear = countBy(o.filter((x) => x.leadDate), (x) => x.leadDate.slice(0, 4)).sort((a, b) => a[0].localeCompare(b[0]));
    const domain = countBy(o, (x) => x.cat || 'Unspecified');
    const repAgg = aggArr(o, (x) => x.rep, 'count');
    const reps = uniq(o.map((x) => x.rep)).sort();
    const matrix = reps.map((r) => ({ rep: r, vals: months.map((mk) => o.filter((x) => x.rep === r && monthKeyOf(x.leadDate) === mk).length) }));
    // raw CRM Leads module
    const raw = s.data.leads.filter((l) => (!s.filters.reps.length || s.filters.reps.includes(l.rep)) && (!win || inRange(l.leadDate, win.start, win.end)));
    const rawMonths = countBy(raw.filter((l) => l.leadDate), (l) => l.leadDate.slice(0, 7)).sort((a, b) => a[0].localeCompare(b[0]));
    return { o, months, cats, monthData, byYear, domain, repAgg, matrix, maxCell: Math.max(1, ...matrix.flatMap((r) => r.vals)), raw, rawMonths,
      rawByOwner: countBy(raw, (l) => l.rep || 'Unassigned'), rawByStatus: countBy(raw, (l) => l.status || 'Unspecified'), totalFunnelValue: sum(o.filter(isFunnel), (x) => x.value) };
  }, [s]);

  const detailCols: Column<Group>[] = [
    { key: 'rep', header: 'Salesperson', sort: (g) => g.key, render: (g) => <b>{g.key}</b>, footer: 'Total' },
    numCol('n', 'Leads', (g) => g.count, (g) => g.count, m.o.length),
    numCol('f', '→ Funnel', (g) => g.funnelCount, (g) => g.funnelCount, m.o.filter(isFunnel).length),
    numCol('l2f', 'L→F %', (g) => <b>{pct(conv(g.rows).leadToFunnel, 0)}</b>, (g) => conv(g.rows).leadToFunnel),
    numCol('won', 'Won', (g) => g.wonCount || <Muted />, (g) => g.wonCount, m.o.filter((x) => x.stage === 'Closed Won').length),
    numCol('fv', 'Funnel value', (g) => inr(g.funnelValue), (g) => g.funnelValue, inr(m.totalFunnelValue)),
    numCol('share', '% of total funnel', (g) => <ShareCell value={g.funnelValue} total={m.totalFunnelValue} />, (g) => g.funnelValue, '100%'),
    { key: 'top', header: 'Top funnel product', render: (g) => {
      const fp: Record<string, number> = {}; g.rows.filter(isFunnel).forEach((x) => (fp[x.product] = (fp[x.product] || 0) + x.value));
      const top = Object.entries(fp).sort((a, b) => b[1] - a[1])[0];
      if (!top) return <Muted />;
      return <><Dot color={CAT_COLOR[g.rows.find((x) => x.product === top[0])?.cat ?? ''] || '#888'} /> {top[0]} <span className="muted">({pct(g.funnelValue ? top[1] / g.funnelValue : 0, 0)} of their funnel)</span></>;
    } },
    { key: 'mix', header: 'Stage mix', width: 150, render: (g) => <StackBar segs={stageSegs(g.byStage)} /> },
  ];

  return (
    <>
      <KpiStrip />
      {m.raw.length > 0 && (
        <Section title="CRM Leads database" description="the raw Leads module — unqualified prospects, counted separately from opportunities">
          <Grid cols="7-5">
            <Card title="Leads created — month on month" hint={`${int(m.raw.length)} leads in the Leads module vs ${int(m.o.length)} opportunities · these are different records`}>
              <StackedBars ariaLabel="CRM leads created per month" data={m.rawMonths.map(([k, n]) => ({ label: monthLabel(k), leads: n }))} series={[{ key: 'leads', name: 'Leads', color: '#3D8CC9' }]} valueFmt={int} />
              <div className="hint mt-2">Charts below count <b>opportunities</b> (deals with a value), which is why their lead numbers are lower. A lead only becomes an opportunity once it is qualified and sized.</div>
            </Card>
            <Card title="Leads by owner" hint="who is sourcing">
              <HBars ariaLabel="CRM leads by owner" rows={m.rawByOwner.map(([k, n]) => ({ label: k, value: n }))} labelWidth={110} color="#3D8CC9" valueFmt={int} />
              <h3 className="card__title mb-2 mt-4">Lead status</h3>
              <table className="tbl tbl--sm"><caption className="sr-only">CRM lead status</caption>
                <tbody>{m.rawByStatus.map(([k, n]) => <tr key={k}><td>{k}</td><td className="r w-[110px]"><ShareCell value={n} total={m.raw.length} color="#3D8CC9" /></td><td className="r num w-11"><b>{int(n)}</b></td></tr>)}</tbody>
              </table>
            </Card>
          </Grid>
        </Section>
      )}

      <Section><Grid cols="7-5">
        <Card title="New leads — month on month" hint="by lead date · stacked by product category">
          <StackedBars ariaLabel="New opportunities per month by category" data={m.monthData} series={m.cats.map((c) => ({ key: c, color: CAT_COLOR[c] }))} valueFmt={int} />
          <Legend items={m.cats.map((c) => ({ label: c, color: CAT_COLOR[c] }))} />
        </Card>
        <Card title="Leads by year" hint="calendar year">
          {m.byYear.map(([y, n]) => (
            <div key={y} className="mb-3"><div className="mb-1 flex items-baseline justify-between text-[13px]"><b>{y}</b><span className="num">{int(n)} leads</span></div>
              <div className="meter"><i style={{ width: `${(n / Math.max(...m.byYear.map((x) => x[1]))) * 100}%` }} /></div></div>
          ))}
          {m.o.length > 0 && (
            <>
              <div className="card__head mt-[18px]"><h3 className="card__title">Lead spread by domain</h3><span className="card__hint">% of {int(m.o.length)} leads</span></div>
              <div className="grid items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
                <Donut ariaLabel="Lead spread by domain" size={150} primary={int(m.o.length)} secondary="leads" items={m.domain.map(([k, n]) => ({ label: k, value: n, color: CAT_COLOR[k] || '#9AA5B4' }))} />
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13px]">
                  {m.domain.map(([k, n]) => <li key={k} className="grid grid-cols-[12px_minmax(0,1fr)_auto_auto] items-center gap-2"><Dot color={CAT_COLOR[k] || '#9AA5B4'} /><span>{k}</span><b className="num">{pct(n / m.o.length, 0)}</b><span className="muted num min-w-9 text-right">{n}</span></li>)}
                </ul>
              </div>
            </>
          )}
          <h3 className="card__title mb-2 mt-[18px]">Leads by rep</h3>
          <HBars ariaLabel="Opportunities by rep" rows={m.repAgg.map((g) => ({ label: g.key, value: g.count }))} labelWidth={110} valueFmt={int} />
        </Card>
      </Grid></Section>

      <Card className="section" title="Lead activity — rep × month" hint="new leads created per month">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Rep by month lead matrix">
          <table className="tbl tbl--sm"><caption className="sr-only">New leads per rep per month</caption>
            <thead><tr><th scope="col">Salesperson</th>{m.months.map((mk) => <th scope="col" key={mk} className="r">{monthLabel(mk)}</th>)}<th scope="col" className="r">Total</th></tr></thead>
            <tbody>{m.matrix.map((r) => <tr key={r.rep}><td><b>{r.rep}</b></td>{r.vals.map((v, i) => <td key={i} className="r num" style={{ background: heatColor(v, m.maxCell) }}>{v || <span className="muted">·</span>}</td>)}<td className="r num"><b>{r.vals.reduce((a, b) => a + b, 0)}</b></td></tr>)}</tbody>
            <tfoot><tr><td>Total</td>{m.months.map((mk) => <td key={mk} className="r num">{m.o.filter((x) => monthKeyOf(x.leadDate) === mk).length}</td>)}<td className="r num">{m.o.length}</td></tr></tfoot>
          </table>
        </div>
      </Card>

      <Card className="section" title="Salesperson lead detail" hint="% share of total funnel value & each rep's strongest funnel product">
        <DataTable caption="Salesperson lead detail" columns={detailCols} rows={m.repAgg} rowKey={(g) => g.key} dense={false} />
      </Card>
      <LeadRegister />
    </>
  );
}
