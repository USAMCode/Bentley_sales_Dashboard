import { useMemo } from 'react';
import { BubbleScatter } from '@/components/charts/BubbleScatter';
import { Donut } from '@/components/charts/Donut';
import { Delta, Dot, Legend, Signal } from '@/components/common/Badges';
import { ShareCell } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { MiniGrid } from '@/components/common/Kpi';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { BENCH_L2F, CAT_COLOR, SOURCE_COLOR, isFunnel, isLost, traffic } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { aggArr, bestWorst, conv, sum, uniq, type Group } from '@/utils/aggregate';
import { monthsBetween, pd } from '@/utils/dates';
import { int, pct, signedPct, truncate } from '@/utils/format';
import type { Opportunity } from '@/types';

type Dim = (o: Opportunity) => string;

function ConversionTable({ title, label, opps, keyFn }: { title: string; label: string; opps: Opportunity[]; keyFn: Dim }) {
  const rows = aggArr(opps, keyFn, 'count').filter((g) => g.count >= 3);
  const totFunnel = sum(opps.filter(isFunnel), (x) => x.value);
  const cols: Column<Group>[] = [
    { key: 'k', header: label, sort: (g) => g.key, render: (g) => <b>{g.key}</b> },
    numCol('l', 'Leads', (g) => g.count, (g) => g.count),
    numCol('f', 'Funnel', (g) => g.funnelCount, (g) => g.funnelCount),
    numCol('lf', 'L→F %', (g) => { const c = conv(g.rows); return <Signal small level={traffic(c.leadToFunnel / 0.5).level}>{pct(c.leadToFunnel, 0)}</Signal>; }, (g) => conv(g.rows).leadToFunnel),
    numCol('w', 'Won', (g) => g.wonCount, (g) => g.wonCount),
    numCol('fw', 'F→Won %', (g) => pct(conv(g.rows).funnelToWon, 0), (g) => conv(g.rows).funnelToWon),
    numCol('s', '% of funnel ₹', (g) => <ShareCell value={g.funnelValue} total={totFunnel} />, (g) => g.funnelValue),
  ];
  return <Card title={title} hint="lead → funnel → won · share of total funnel"><DataTable caption={title} columns={cols} rows={rows} rowKey={(g) => g.key} /></Card>;
}

/** Lead quality: qualified = reached funnel; dead = lost before funnel, or stale 6m+ and never progressed. */
function classify(x: Opportunity, today: Date): 'qualified' | 'dead' | 'progress' {
  if (x.funnelDate) return 'qualified';
  if (isLost(x)) return 'dead';
  const d = pd(x.leadDate);
  return d && monthsBetween(d, today) > 6 ? 'dead' : 'progress';
}

function QualityTable({ title, label, opps, keyFn, color, today }: { title: string; label: string; opps: Opportunity[]; keyFn: Dim; color: (k: string) => string | undefined; today: Date }) {
  const rows = uniq(opps.map(keyFn)).map((k) => {
    const items = opps.filter((x) => keyFn(x) === k); const cl = items.map((x) => classify(x, today));
    const leads = items.length; const qualified = cl.filter((c) => c === 'qualified').length; const dead = cl.filter((c) => c === 'dead').length;
    return { k, leads, qualified, dead, prog: cl.filter((c) => c === 'progress').length, quality: leads ? qualified / leads : 0 };
  }).filter((r) => r.leads >= 3).sort((a, b) => b.quality - a.quality);
  const bw = bestWorst(rows.filter((r) => r.leads >= 5), (r) => r.quality);
  const advice = bw.best && bw.worst && bw.best.k !== bw.worst.k
    ? <><b>{bw.best.k}</b> delivers the best database ({pct(bw.best.quality, 0)} reach funnel); <b>{bw.worst.k}</b> is weakest ({pct(bw.worst.quality, 0)}, {pct(bw.worst.dead / bw.worst.leads, 0)} junk) — push marketing to improve or requalify.</>
    : 'Build more lead history to grade database quality.';
  const cols: Column<(typeof rows)[number]>[] = [
    { key: 'k', header: label, sort: (r) => r.k, render: (r) => <>{color(r.k) && <Dot color={color(r.k)!} />} <b>{r.k}</b></> },
    numCol('l', 'Leads', (r) => r.leads, (r) => r.leads),
    numCol('q', 'Qualified', (r) => <span className="text-pos-ink">{r.qualified}</span>, (r) => r.qualified),
    numCol('qp', 'Quality %', (r) => <Signal small level={r.quality >= BENCH_L2F ? 'green' : r.quality >= BENCH_L2F * 0.65 ? 'amber' : 'red'}>{pct(r.quality, 0)}</Signal>, (r) => r.quality),
    numCol('p', 'In play', (r) => <span className="muted">{r.prog}</span>, (r) => r.prog),
    numCol('d', 'Junk', (r) => <span className="text-neg-ink">{r.dead || '—'}</span>, (r) => r.dead),
    numCol('dp', 'Junk %', (r) => <ShareCell value={r.dead} total={r.leads} color="#C9445F" />, (r) => (r.leads ? r.dead / r.leads : 0)),
  ];
  return <Card title={title} hint="quality = reached funnel ÷ leads · junk = dead before funnel"><DataTable caption={title} columns={cols} rows={rows} rowKey={(r) => r.k} /><div className="hint mt-2">{advice}</div></Card>;
}

export default function ConversionPage() {
  const s = useDashboard(); const o = s.view.opps; const cats = s.data.cats;
  const m = useMemo(() => {
    const total = o.length; const cl = o.map((x) => classify(x, s.today));
    const qual = cl.filter((c) => c === 'qualified').length; const dead = cl.filter((c) => c === 'dead').length;
    const prod = aggArr(o, (x) => x.product, 'count').filter((g) => g.count >= 4);
    return { overall: conv(o), total, qual, dead, qPct: total ? qual / total : 0, jPct: total ? dead / total : 0,
      bubbles: prod.map((g) => ({ label: truncate(g.key, 14), leads: g.count, l2f: conv(g.rows).leadToFunnel, value: g.value, color: CAT_COLOR[g.rows[0].cat] || '#8A99AB' })),
      leadSplit: cats.map((c) => ({ label: c, value: o.filter((x) => x.cat === c).length, color: CAT_COLOR[c] })),
      funSplit: cats.map((c) => ({ label: c, value: o.filter((x) => x.cat === c && isFunnel(x)).length, color: CAT_COLOR[c] })) };
  }, [o, cats, s.today]);
  const totLead = m.total; const totFun = o.filter(isFunnel).length;
  const grade = m.qPct >= 0.45 ? { g: 'A', l: 'green' as const, t: 'Strong database' } : m.qPct >= 0.32 ? { g: 'B', l: 'amber' as const, t: 'Acceptable, room to improve' } : { g: 'C', l: 'red' as const, t: 'Weak — requalify leads' };

  return (
    <>
      <KpiStrip />
      <Section><MiniGrid cells={[
        { value: int(m.overall.leads), label: 'Total leads' }, { value: int(m.overall.funnel), label: 'Reached funnel' },
        { value: pct(m.overall.leadToFunnel, 1), label: 'Lead → funnel', color: '#0E5D44' }, { value: int(m.overall.won), label: 'Won' },
        { value: pct(m.overall.funnelToWon, 1), label: 'Funnel → won', color: '#2E8B57' }, { value: pct(m.overall.leadToWon, 1), label: 'Lead → won' }]} /></Section>
      <Section><Grid cols={2}>
        <ConversionTable title="Conversion by salesperson" label="Salesperson" opps={o} keyFn={(x) => x.rep} />
        <ConversionTable title="Conversion by region" label="Region" opps={o} keyFn={(x) => x.region} />
      </Grid></Section>
      <Section><Grid cols={2}>
        <ConversionTable title="Conversion by product category" label="Product category" opps={o} keyFn={(x) => x.cat} />
        <ConversionTable title="Conversion by source" label="Source" opps={o} keyFn={(x) => x.source} />
      </Grid></Section>

      <Section title="Lead quality — database & source scorecard" description="marketing KPI · how many shared leads actually become funnel for the product teams">
        <MiniGrid className="mb-3.5" cells={[
          { value: int(m.total), label: 'Leads shared' }, { value: int(m.qual), label: 'Became funnel', color: '#1E6B3F' }, { value: pct(m.qPct, 0), label: 'Quality rate', color: '#0E5D44' },
          { value: int(m.dead), label: 'Junk (dead before funnel)', color: '#A03253' }, { value: pct(m.jPct, 0), label: 'Junk rate', color: '#A03253' },
          { value: <Signal level={grade.l}>Grade {grade.g}</Signal>, label: grade.t }]} />
        <Grid cols={2}>
          <QualityTable title="Lead quality by source" label="Source" opps={o} keyFn={(x) => x.source} color={(k) => SOURCE_COLOR[k]} today={s.today} />
          <QualityTable title="Lead quality by product category" label="Product category" opps={o} keyFn={(x) => x.cat} color={(k) => CAT_COLOR[k]} today={s.today} />
        </Grid>
      </Section>

      <Section><Grid cols="7-5">
        <Card title="Which products convert best" hint="x = leads · y = lead→funnel % · bubble = value">
          <BubbleScatter points={m.bubbles} ariaLabel="Product lead-to-funnel conversion bubble chart" />
          <Legend items={cats.map((c) => ({ label: c, color: CAT_COLOR[c] }))} />
        </Card>
        <Card title="Category split: leads vs funnel" hint="% of total">
          <div className="flex flex-wrap justify-center gap-[18px] text-center">
            <div><Donut ariaLabel="Leads by category" size={140} items={m.leadSplit} primary={int(totLead)} secondary="leads" /><div className="hint mt-1.5">Leads</div></div>
            <div><Donut ariaLabel="Funnel by category" size={140} items={m.funSplit} primary={int(totFun)} secondary="funnel" /><div className="hint mt-1.5">Funnel</div></div>
          </div>
          <table className="tbl tbl--sm mt-3"><caption className="sr-only">Category share of leads versus funnel</caption>
            <thead><tr><th scope="col">Category</th><th scope="col" className="r">Lead %</th><th scope="col" className="r">Funnel %</th><th scope="col" className="r">Shift</th></tr></thead>
            <tbody>{cats.map((c) => { const lp = totLead ? o.filter((x) => x.cat === c).length / totLead : 0; const fp = totFun ? o.filter((x) => x.cat === c && isFunnel(x)).length / totFun : 0; const sh = fp - lp;
              return <tr key={c}><td><Dot color={CAT_COLOR[c]} /> {c}</td><td className="r num">{pct(lp, 0)}</td><td className="r num">{pct(fp, 0)}</td><td className="r num"><Delta value={Math.abs(sh) > 0.005 ? sh : 0}>{signedPct(sh, 0)}</Delta></td></tr>; })}</tbody>
          </table>
        </Card>
      </Grid></Section>
    </>
  );
}
