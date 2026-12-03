import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { Dot, Legend } from '@/components/common/Badges';
import { ShareCell } from '@/components/common/Bars';
import { Card, Grid } from '@/components/common/Card';
import { RichText } from '@/components/common/RichText';
import { SOURCE_COLOR, CAT_COLOR, colorAt, LEVEL_COLOR, traffic } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { buildOverview } from '@/utils/overview';
import { inr, int } from '@/utils/format';

const NEW = '#E0A33E'; const EXISTING = '#0E5D44';
const Go = ({ to, children }: { to: string; children: string }) => <Link to={to} className="text-xs font-semibold text-brand hover:underline">{children} →</Link>;
const Group = ({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) => (
  <div className={`rounded-card border border-rule bg-surface p-4 shadow-card ${tone}`}><div className="flabel mb-2.5">{title}</div><div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">{children}</div></div>
);
const Stat = ({ label, value, sub, color }: { label: string; value: React.ReactNode; sub?: React.ReactNode; color?: string }) => (
  <div><div className="text-[11px] text-ink-4">{label}</div><div className="num text-[22px] font-semibold" style={{ color }}>{value}</div>{sub && <div className="text-[11px] text-ink-3">{sub}</div>}</div>
);
function Split({ label, total, a, b }: { label: string; total: string; a: number; b: number }) {
  const t = a + b; const seg = (v: number, c: string) => v > 0 && <span className="flex items-center justify-center text-[10.5px] font-semibold text-white" style={{ width: `${(v / t) * 100}%`, background: c }}>{v / t >= 0.18 ? `${Math.round((v / t) * 100)}%` : ''}</span>;
  return <div><div className="mb-1 flex justify-between text-xs"><span>{label}</span><b className="num">{total}</b></div><div className="flex h-[22px] overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`${label}: ${Math.round((b / (t || 1)) * 100)}% existing, ${Math.round((a / (t || 1)) * 100)}% new`}>{t > 0 && <>{seg(b, EXISTING)}{seg(a, NEW)}</>}</div></div>;
}

export default function OverviewPage() {
  const s = useDashboard();
  const o = useMemo(() => buildOverview(s), [s]);
  const T = o.T; const col = LEVEL_COLOR[o.paceLevel];
  const maxIntake = Math.max(1, ...o.intake.map((x) => x.total));
  const bar = (p: number, c: string) => <ShareCell value={p} total={1} color={c} />;
  const mixTable = (rows: typeof o.productMix, label: string, colors?: Record<string, string>) => (
    <table className="tbl tbl--sm"><caption className="sr-only">Revenue by {label}</caption>
      <thead><tr><th scope="col">{label}</th><th scope="col" className="r">Revenue</th><th scope="col" className="r">Share</th><th scope="col" className="r">Pipeline</th></tr></thead>
      <tbody>{rows.map((r, i) => { const c = colors?.[r.key] ?? colorAt(i); return <tr key={r.key}><td><Dot color={c} /> <b>{r.key}</b></td><td className="r num">{r.rev ? inr(r.rev) : <span className="muted">—</span>}</td><td className="r">{bar(o.rev ? r.rev / o.rev : 0, c)}</td><td className="r num muted">{r.pipe ? inr(r.pipe) : '—'}</td></tr>; })}</tbody>
    </table>
  );
  return (
    <div className="mt-3.5 flex flex-col gap-[15px]">
      <div className="grid gap-[15px] xl:grid-cols-[3fr_4fr_2fr]">
        <Group title="Actual revenue · invoiced" tone="border-t-[3px] border-t-pos">
          <Stat label="Revenue" value={inr(o.rev)} sub={`${o.bills.length} orders`} color="#1E6B3F" />
          <Stat label="Customers" value={o.nCust} sub={`${o.nNew} new · ${o.nEx} existing`} />
          <Stat label="Avg / customer" value={o.nCust ? inr(o.rev / o.nCust) : '—'} sub="revenue ÷ unique accounts" />
        </Group>
        <Group title="Target · KRA FY26-27" tone="border-t-[3px] border-t-navy">
          {T.na || !T.full ? <Stat label="Target" value={<span className="muted">—</span>} sub={T.na || 'No quota holders in this selection'} /> : (
            <>
              <Stat label={s.filters.period === 'q' ? 'Quarter target' : 'Period target'} value={inr(T.full)} sub={`${T.quotaReps.length} quota holders`} />
              <div><div className="text-[11px] text-ink-4">Achieved</div><div className="num text-[22px] font-semibold" style={{ color: col }}>{o.pctTxt(o.ach)}</div>
                <div className="relative mt-1 h-[7px] rounded-full bg-surface-3"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, (o.ach ?? 0) * 100)}%`, background: col }} /><b className="absolute -bottom-0.5 -top-0.5 w-0.5 bg-ink-3 opacity-60" style={{ left: `${Math.min(100, (T.toDate / T.full) * 100)}%` }} title="pace to date" /></div>
                <div className="mt-1 text-[11px] text-ink-3">{o.pctTxt(o.pace)} of pace to date{T.partial ? ` · on ${inr(o.revT)} from Apr 26` : ''}</div></div>
              <Stat label="Balance to go" value={inr(o.balance)} sub={`to-date target ${inr(T.toDate)}`} />
            </>
          )}
        </Group>
        <Group title="Pipeline · CRM open funnel" tone="border-t-[3px] border-t-info">
          <Stat label="Open pipeline" value={inr(o.pipe)} sub={`${o.openCount} deals${o.cover != null ? ` · ${o.cover.toFixed(1)}× balance` : ''}`} />
          <Stat label="Leads / opps" value={int(s.view.opps.length)} sub={`${o.pctTxt(o.cv.leadToFunnel)} reached funnel`} />
        </Group>
      </div>
      {o.notes.map((n) => <div key={n} className="rounded-chip border border-warn/40 bg-warn-tint px-3 py-2 text-xs text-warn-ink" role="note">{n}</div>)}

      <Grid cols={3}>
        <Card title="Where to focus" hint="auto-generated from this view">
          {o.focus.length ? <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13px]">{o.focus.map((f, i) => <li key={i} className="flex gap-2.5"><i className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: LEVEL_COLOR[f.lv] }} aria-label={f.lv} /><span><RichText text={f.text} /></span></li>)}</ul> : <div className="muted text-xs">Nothing flagged for this selection.</div>}
        </Card>
        <Card title="Customer mix" actions={<Go to="/billing">Orders</Go>}>
          <div className="flex flex-col gap-2.5"><Split label="Customers" total={String(o.nCust)} a={o.nNew} b={o.nEx} /><Split label="Revenue" total={inr(o.rev)} a={o.rNew} b={o.rEx} /></div>
          <Legend items={[{ label: 'Existing', color: EXISTING }, { label: 'New', color: NEW }]} />
          <div className="mt-1 grid grid-cols-2 gap-3 text-xs">
            <div><div className="minicell__l">Existing · {o.nEx} accts</div><div className="num font-semibold">{inr(o.rEx)}</div><div className="text-[11px] text-ink-3">{o.nEx ? `${inr(o.rEx / o.nEx)} / customer` : '—'}</div></div>
            <div><div className="minicell__l">New · {o.nNew} accts</div><div className="num font-semibold">{inr(o.rNew)}</div><div className="text-[11px] text-ink-3">{o.nNew ? `${inr(o.rNew / o.nNew)} / customer` : '—'}</div></div>
          </div>
          <div className="hint mt-1.5">Existing = billed before the period, renewal order, or tagged existing. Order history starts May 2025.</div>
        </Card>
        <Card title="Customers entering the funnel" actions={<Go to="/growth">Funnel growth</Go>}>
          <div className="mb-1"><span className="num text-lg font-semibold">{o.uniqueCustomers}</span> <span className="text-[11px] text-ink-3">unique customers · {o.firstInPeriod} first-time</span></div>
          <div className="flex h-[132px] items-end gap-1" role="img" aria-label="Unique customers entering the funnel per month">
            {o.intake.map((x) => (
              <div key={x.m} className="flex flex-1 flex-col items-center justify-end" title={`${x.label}: ${x.total} unique (${x.first} first-time)`}>
                <div className="num text-[10px] text-ink-3">{x.total || ''}</div>
                <div className="flex w-full flex-col-reverse overflow-hidden rounded-t" style={{ height: (x.total / maxIntake) * 96 }}><span style={{ flex: x.first, background: '#0E5D44' }} /><span style={{ flex: x.returning, background: '#9DB2C9' }} /></div>
                <div className="mt-1 text-[9.5px] text-ink-4">{x.label}</div>
              </div>
            ))}
          </div>
          <Legend items={[{ label: 'First-time in funnel', color: '#0E5D44' }, { label: 'Returning', color: '#9DB2C9' }]} />
        </Card>
      </Grid>

      <Grid cols="7-5">
        <Card title="Contribution by person" hint="Ach. colour = vs pace to date" actions={<Go to="/goals">Goals</Go>}>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Contribution by person"><table className="tbl tbl--sm"><caption className="sr-only">Revenue, target, achievement and pipeline by person</caption>
            <thead><tr><th scope="col">Person</th><th scope="col" className="r">Revenue</th><th scope="col" className="r">Share</th><th scope="col" className="r">Target</th><th scope="col" className="r">Ach.</th><th scope="col" className="r">Opps</th><th scope="col" className="r">Pipeline</th></tr></thead>
            <tbody>{o.people.map((x) => { const a = x.target ? x.revT / x.target : null; const lv = x.toDate ? traffic(x.revT / x.toDate).color : undefined;
              return <tr key={x.name}><td>{x.other ? <span className="muted">{x.name}</span> : <b>{x.name}</b>}</td><td className="r num">{x.rev ? inr(x.rev) : <span className="muted">—</span>}</td><td className="r">{bar(o.rev ? x.rev / o.rev : 0, '#2E8B57')}</td><td className="r num">{x.target ? inr(x.target) : <span className="muted">—</span>}</td><td className="r num">{a != null ? <span style={{ color: x.other ? undefined : lv, fontWeight: 600 }}>{o.pctTxt(a)}</span> : <span className="muted">—</span>}</td><td className="r num">{x.opps || <span className="muted">0</span>}</td><td className="r num muted">{x.pipe ? inr(x.pipe) : '—'}</td></tr>; })}</tbody>
            <tfoot><tr><td>Total</td><td className="r num">{inr(o.rev)}</td><td className="r num">100%</td><td className="r num">{T.full ? inr(T.full) : '—'}</td><td className="r num">{o.ach != null ? o.pctTxt(o.ach) : '—'}</td><td className="r num">{s.view.opps.length}</td><td className="r num">{inr(o.pipe)}</td></tr></tfoot></table></div>
        </Card>
        <Card title="Revenue by product line" actions={<Go to="/products">Products</Go>}>{mixTable(o.productMix, 'Product line', CAT_COLOR)}</Card>
      </Grid>

      <Grid cols={3}>
        <Card title="Business by source" actions={<Go to="/billing">Orders</Go>}>
          <table className="tbl tbl--sm"><caption className="sr-only">Invoiced revenue by order-sheet lead source</caption>
            <thead><tr><th scope="col">Source</th><th scope="col" className="r">Revenue</th><th scope="col" className="r">% of business</th><th scope="col" className="r">Orders</th></tr></thead>
            <tbody>{o.bizSources.map((r) => { const c = SOURCE_COLOR[r.key] || '#9DB2C9'; return <tr key={r.key} title={`Order-sheet values: ${[...r.raw].join(', ')}`}><td><Dot color={c} /> <b>{r.key}</b></td><td className="r num">{inr(r.rev)}</td><td className="r">{bar(o.rev ? r.rev / o.rev : 0, c)}</td><td className="r num">{r.n}</td></tr>; })}</tbody>
            <tfoot><tr><td>Total</td><td className="r num">{inr(o.rev)}</td><td className="r num">100%</td><td className="r num">{o.bills.length}</td></tr></tfoot></table>
          <div className="hint mt-1.5">Invoiced revenue by the order sheet's Lead source. Bentley includes "Bentley/LC"; salesperson names are grouped as Salesperson generated.</div>
        </Card>
        <Card title="Opportunities by source" actions={<Go to="/sources">Sources</Go>}>
          <table className="tbl tbl--sm"><caption className="sr-only">Opportunities by CRM funnel source</caption>
            <thead><tr><th scope="col">CRM source</th><th scope="col" className="r">Opps</th><th scope="col" className="r">Share</th><th scope="col" className="r">→ Funnel</th><th scope="col" className="r">Won value</th></tr></thead>
            <tbody>{o.crmSources.map((g) => { const c = SOURCE_COLOR[g.key] || '#8A99AB'; const l2f = g.count ? g.funnelCount / g.count : 0; return <tr key={g.key}><td><Dot color={c} /> <b>{g.key}</b></td><td className="r num">{g.count}</td><td className="r">{bar(s.view.opps.length ? g.count / s.view.opps.length : 0, c)}</td><td className="r num">{o.pctTxt(l2f)}</td><td className="r num">{g.wonValue ? inr(g.wonValue) : <span className="muted">—</span>}</td></tr>; })}</tbody></table>
          <div className="hint mt-1.5">CRM Funnel Source (OEM = Bentley). Won value = CRM closed-won deal value.</div>
        </Card>
        <Card title="Revenue by region" actions={<Go to="/regions">Regions</Go>}>{mixTable(o.regionMix, 'Region')}</Card>
      </Grid>
    </div>
  );
}
