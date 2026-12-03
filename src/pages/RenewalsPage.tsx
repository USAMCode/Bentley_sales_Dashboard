import { useMemo, useState } from 'react';
import { StackedBars } from '@/components/charts/StackedBars';
import { Dot, Legend, Muted, Signal } from '@/components/common/Badges';
import { StackBar } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { SearchInput, SelectInput } from '@/components/common/Controls';
import { KpiCard } from '@/components/common/Kpi';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { RENEWAL_GRACE_DAYS, traffic } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { sum, uniq } from '@/utils/aggregate';
import { downloadCsv } from '@/utils/csv';
import { monthKey, monthLabel } from '@/utils/dates';
import { inr, pct } from '@/utils/format';
import { buildRenewals, RENEWAL_COLORS, type RenewalRow, type RenewalStatus } from '@/utils/renewals';

const ORDER: Record<string, number> = { Lost: 0, Overdue: 1, Upcoming: 2, Renewed: 3 };
const OUTCOMES: RenewalStatus[] = ['Renewed', 'Overdue', 'Lost', 'Upcoming'];

export default function RenewalsPage() {
  const s = useDashboard();
  const [q, setQ] = useState(''); const [status, setStatus] = useState('');
  const m = useMemo(() => {
    const { rows, orphan, cur, fyStart } = buildRenewals(s);
    const due = rows.filter((r) => r.status !== 'Next FY'); const sofar = due.filter((r) => r.status !== 'Upcoming');
    const A = (a: RenewalRow[]) => sum(a, (r) => r.amount); const by = (st: string) => due.filter((r) => r.status === st);
    const ren = by('Renewed'); const lost = by('Lost'); const od = by('Overdue'); const up = by('Upcoming');
    const target = s.data.goals.meta.kpis.k2_renewalRate || 0.9;
    const months: string[] = []; { const d = new Date(cur.start); while (d <= cur.end) { months.push(monthKey(d)); d.setMonth(d.getMonth() + 1); } }
    const bars = months.map((mk) => { const rs = due.filter((r) => r.due.slice(0, 7) === mk); return { label: monthLabel(mk), ...Object.fromEntries(OUTCOMES.map((o) => [o, A(rs.filter((r) => r.status === o))])) }; }) as ({ label: string } & Record<string, number | string>)[];
    const rate = (d: RenewalRow[]) => { const sf = d.filter((r) => r.status !== 'Upcoming'); return sf.length ? d.filter((r) => r.status === 'Renewed').length / sf.length : null; };
    const segs = (d: RenewalRow[]) => OUTCOMES.map((o) => ({ key: o, value: A(d.filter((r) => r.status === o)), color: RENEWAL_COLORS[o] }));
    const repRows = uniq(due.map((r) => r.rep)).sort().map((rp) => { const d = due.filter((r) => r.rep === rp); const g = (st: string) => A(d.filter((r) => r.status === st)); return { rp, cnt: d.length, val: A(d), ren: g('Renewed'), lost: g('Lost'), od: g('Overdue'), up: g('Upcoming'), rate: rate(d) }; }).sort((a, b) => b.val - a.val);
    const famRows = uniq(due.map((r) => r.family)).map((fm) => { const d = due.filter((r) => r.family === fm); return { fm, val: A(d), rate: rate(d), segs: segs(d) }; }).sort((a, b) => b.val - a.val);
    const list = due.slice().sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.amount - a.amount);
    return { cur, fyStart, due, sofar, ren, lost, od, up, orphan, target, bars, repRows, famRows, list, A,
      rateCnt: sofar.length ? ren.length / sofar.length : 0, rateVal: A(sofar) ? A(ren) / A(sofar) : 0, mismatch: ren.filter((r) => r.tagMismatch).length };
  }, [s]);
  const fyL = `FY${String(m.fyStart).slice(2)}-${String(m.fyStart + 1).slice(2)}`; const pfyL = `FY${String(m.fyStart - 1).slice(2)}-${String(m.fyStart).slice(2)}`;
  const filtered = useMemo(() => { const t = q.trim().toLowerCase(); return m.list.filter((r) => (!status || r.status === status) && (!t || [r.account, r.family, r.rep].join(' ').toLowerCase().includes(t))); }, [m.list, q, status]);
  const tv = traffic(m.rateVal / m.target);

  const repCols: Column<(typeof m.repRows)[number]>[] = [
    { key: 'r', header: 'Rep', sort: (r) => r.rp, render: (r) => <><b>{r.rp}</b> <span className="muted">({r.cnt})</span></> },
    numCol('b', 'Base', (r) => inr(r.val), (r) => r.val), numCol('n', 'Renewed', (r) => inr(r.ren), (r) => r.ren),
    numCol('l', 'Lost', (r) => (r.lost ? <span className="text-neg">{inr(r.lost)}</span> : '—'), (r) => r.lost), numCol('o', 'Overdue', (r) => (r.od ? inr(r.od) : '—'), (r) => r.od),
    numCol('u', 'To come', (r) => (r.up ? inr(r.up) : '—'), (r) => r.up),
    numCol('t', 'Rate', (r) => (r.rate == null ? <span className="muted">not due</span> : <Signal level={traffic(r.rate / m.target).level}>{pct(r.rate, 0)}</Signal>), (r) => r.rate ?? -1),
  ];
  const famCols: Column<(typeof m.famRows)[number]>[] = [
    { key: 'f', header: 'Product', sort: (r) => r.fm, render: (r) => <b>{r.fm}</b> }, numCol('b', 'Base', (r) => inr(r.val), (r) => r.val),
    { key: 'o', header: 'Outcome', width: '38%', render: (r) => <StackBar segs={r.segs} /> }, numCol('r', 'Rate', (r) => (r.rate == null ? <Muted /> : pct(r.rate, 0)), (r) => r.rate ?? -1),
  ];
  const regCols: Column<RenewalRow>[] = [
    { key: 's', header: 'Status', sort: (r) => ORDER[r.status], render: (r) => <span className="signal" style={{ color: RENEWAL_COLORS[r.status] }}><Dot color={RENEWAL_COLORS[r.status]} />{r.status}{(r.status === 'Lost' || r.status === 'Overdue') && <span className="muted"> {r.daysPast}d</span>}</span> },
    { key: 'c', header: 'Customer', sort: (r) => r.account, render: (r) => <b>{r.account}</b> },
    { key: 'p', header: 'Product', sort: (r) => r.family, render: (r) => <>{r.family}{r.tagMismatch && <span className="muted" title="Tagged New in order sheet"> · tagged New</span>}</> },
    { key: 'r', header: 'Rep', sort: (r) => r.rep, render: (r) => <>{r.rep}{r.renRep && r.renRep !== r.rep && <div className="muted text-[11px]">renewed by {r.renRep}</div>}</> },
    numCol('i', `${pfyL} invoice`, (r) => r.lastInv, (r) => r.lastInv), numCol('q', 'Qty', (r) => r.qty || '—', (r) => r.qty), numCol('v', `${pfyL} value`, (r) => inr(r.amount), (r) => r.amount),
    numCol('d', 'Due', (r) => r.due, (r) => r.due), numCol('rd', 'Renewed on', (r) => r.renDate || '—', (r) => r.renDate), numCol('rv', 'Renewal value', (r) => (r.renAmt ? inr(r.renAmt) : '—'), (r) => r.renAmt),
  ];
  const kpiMeta = m.cur.end.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

  return (
    <>
      <KpiStrip />
      <Section><Grid cols={5}>
        <KpiCard variant="brand" label="Renewal success rate" value={pct(m.rateCnt, 0)} sub={`${m.ren.length} of ${m.sofar.length} due so far renewed · ${pct(m.rateVal, 0)} by value · target ${pct(m.target, 0)}`} />
        <KpiCard label="Renewed" value={inr(m.A(m.ren))} sub={`${m.ren.length} subscriptions · renewal orders ${inr(sum(m.ren, (r) => r.renAmt))}`} />
        <KpiCard label="Lost renewals" value={inr(m.A(m.lost))} valueStyle={{ color: m.lost.length ? '#C9445F' : undefined }} sub={`${m.lost.length} subscriptions · >${RENEWAL_GRACE_DAYS} days past due, no order`} />
        <KpiCard label="Overdue (in grace)" value={inr(m.A(m.od))} valueStyle={{ color: m.od.length ? '#B7791F' : undefined }} sub={`${m.od.length} due in the last ${RENEWAL_GRACE_DAYS} days · chase now`} />
        <KpiCard label="Still to come this FY" value={inr(m.A(m.up))} sub={`${m.up.length} subscriptions due before ${kpiMeta}`} />
      </Grid></Section>

      <Section><Grid cols="7-5">
        <Card title={`Renewals due by month — ${fyL}`} hint={`${pfyL} subscription value, placed in the month it falls due · coloured by outcome`}>
          <StackedBars ariaLabel="Renewal value due by month, coloured by outcome" data={m.bars} series={OUTCOMES.map((o) => ({ key: o, color: RENEWAL_COLORS[o] }))} valueFmt={(n) => inr(n, { symbol: false })} />
          <Legend items={OUTCOMES.map((o) => ({ label: o, color: RENEWAL_COLORS[o] }))} />
        </Card>
        <Card title="Renewal success" hint={`subscriptions already due in ${fyL}`}>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div><div className="minicell__l">By count</div><div className="num text-[34px] font-semibold" style={{ color: traffic(m.rateCnt / m.target).color }}>{pct(m.rateCnt, 0)}</div><div className="hint">{m.ren.length} of {m.sofar.length} renewed</div></div>
            <div><div className="minicell__l">By value</div><div className="num text-[34px] font-semibold" style={{ color: tv.color }}>{pct(m.rateVal, 0)}</div><div className="hint">{inr(m.A(m.ren))} of {inr(m.A(m.sofar))}</div></div>
          </div>
          <div className="hint my-1.5 mb-2.5 text-center">K2 target {pct(m.target, 0)}</div>
          <table className="tbl tbl--sm"><caption className="sr-only">Renewals due so far</caption>
            <thead><tr><th scope="col">Due so far</th><th scope="col" className="r">Count</th><th scope="col" className="r">Value</th></tr></thead>
            <tbody>
              {([['Renewed', m.ren], ['Lost', m.lost], ['Overdue', m.od]] as const).map(([l, a]) => <tr key={l}><td><Dot color={RENEWAL_COLORS[l]} /> {l}</td><td className="r num">{a.length}</td><td className="r num">{inr(m.A(a))}</td></tr>)}
            </tbody>
            <tfoot><tr><td>Total due so far</td><td className="r num">{m.sofar.length}</td><td className="r num">{inr(m.A(m.sofar))}</td></tr><tr><td className="muted">Not yet due this FY</td><td className="r num muted">{m.up.length}</td><td className="r num muted">{inr(m.A(m.up))}</td></tr></tfoot>
          </table>
        </Card>
      </Grid></Section>

      <Section><Grid cols={2}>
        <Card title="By salesperson" hint="rate = renewed ÷ due so far, by count"><DataTable caption="Renewals by salesperson" columns={repCols} rows={m.repRows} rowKey={(r) => r.rp} /></Card>
        <Card title="By product" hint="renewable base value · split by outcome"><DataTable caption="Renewals by product" columns={famCols} rows={m.famRows} rowKey={(r) => r.fm} /></Card>
      </Grid></Section>

      <Card className="section" title="Renewal register" hint={<>each {pfyL} subscription checked against {fyL} orders for the same customer + product · <b>{filtered.length}</b> rows</>}
        actions={<div className="flex flex-wrap gap-2"><SearchInput label="Search renewals" value={q} onChange={setQ} placeholder="Search customer, product…" />
          <SelectInput label="Status" value={status} onChange={setStatus} options={['', 'Lost', 'Overdue', 'Upcoming', 'Renewed'].map((v) => ({ value: v, label: v || 'All statuses' }))} />
          <button type="button" className="btn" onClick={() => downloadCsv('renewals.csv', ['Status', 'Days past due', 'Customer', 'Product', 'Rep', 'Last FY invoice', 'Qty', 'Last FY value', 'Due', 'Renewed on', 'Renewal value', 'Renewed by', 'Tagged New'], filtered.map((r) => [r.status, r.status === 'Lost' || r.status === 'Overdue' ? r.daysPast : '', r.account, r.family, r.rep, r.lastInv, r.qty, Math.round(r.amount), r.due, r.renDate, Math.round(r.renAmt) || '', r.renRep, r.tagMismatch ? 'yes' : '']))}>Download CSV</button></div>}>
        <DataTable caption="Renewal register" columns={regCols} rows={filtered} rowKey={(_, i) => i} maxHeight={560} pageSize={150} empty="No renewable subscriptions in this selection." />
        <div className="hint mt-2">A {pfyL} order with a 1-year / Select term is “renewed” when any {fyL} order exists for the same customer and product family. Perpetual licences are excluded. Lost = more than {RENEWAL_GRACE_DAYS} days past the anniversary with no order.{m.mismatch ? <> <b>{m.mismatch}</b> renewals were tagged “New” in the order sheet.</> : null}{m.orphan.length ? <> <b>{m.orphan.length}</b> {fyL} orders tagged “Renewal” ({inr(sum(m.orphan, (b) => b.amount))}) have no {pfyL} order to match — renewals of older contracts.</> : null}</div>
      </Card>
    </>
  );
}
