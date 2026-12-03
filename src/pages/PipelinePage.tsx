import { useMemo } from 'react';
import { DivergingBars } from '@/components/charts/DivergingBars';
import { Legend, Muted, Signal, StageBadge } from '@/components/common/Badges';
import { heatColor, ShareCell, StackBar } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { MiniGrid } from '@/components/common/Kpi';
import { SegmentedControl } from '@/components/common/Controls';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { FUNNEL_STAGES_WITH_HOLD, STAGE_COLOR, isFunnel, isHold, isLost, isOpenFunnel } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import type { Opportunity } from '@/types';
import { accountKey, sum, uniq } from '@/utils/aggregate';
import { daysBetween, monthKeyOf, monthLabel, monthsBetween, pd } from '@/utils/dates';
import { inr, pct, signedInr, signedPct } from '@/utils/format';
import type { PipeWindow, StaleMin } from '@/utils/metrics';
import { monthMovement, windowMonths, WINDOW_LABEL } from '@/utils/movement';

const BUCKETS = [
  { key: '<2m', label: '< 2 months', test: (m: number) => m < 2 },
  { key: '2-4m', label: '2 – 4 months', test: (m: number) => m >= 2 && m < 4 },
  { key: '4-6m', label: '4 – 6 months', test: (m: number) => m >= 4 && m < 6 },
  { key: '6m+', label: '6+ months', test: (m: number) => m >= 6 },
];
const STALE_MIN: Record<StaleMin, number> = { all: 0, '2': 2, '4': 4, '6': 6 };
export const WINDOW_OPTIONS: { value: PipeWindow; label: string }[] = [{ value: '2m', label: '2M' }, { value: '6m', label: '6M' }, { value: '12m', label: '12M' }, { value: 'all', label: 'All' }];

/** Growth-by-dimension table (added / lost / hold / net) within the chosen window. */
function RatioTable({ title, label, opps, keyFn, set, winLabel }: { title: string; label: string; opps: Opportunity[]; keyFn: (o: Opportunity) => string; set: Set<string>; winLabel: string }) {
  const inWin = (d: string) => { const k = monthKeyOf(d); return !!k && set.has(k); };
  const rows = uniq(opps.map(keyFn)).map((k) => {
    const items = opps.filter((x) => keyFn(x) === k);
    const added = sum(items.filter((x) => inWin(x.funnelDate)), (x) => x.value);
    const lost = sum(items.filter((x) => isLost(x) && inWin(x.closeDate)), (x) => x.value);
    const hold = sum(items.filter((x) => isHold(x) && inWin(x.funnelDate)), (x) => x.value);
    const net = added - lost - hold;
    return { k, added, lost, hold, net, netPct: added ? net / added : 0 };
  }).filter((r) => r.added || r.lost || r.hold).sort((a, b) => b.added - a.added);
  const tot = sum(rows, (r) => r.added);
  const cols: Column<(typeof rows)[number]>[] = [
    { key: 'k', header: label, sort: (r) => r.k, render: (r) => <b>{r.k}</b> },
    numCol('a', 'Added', (r) => <span className="text-pos-ink">{inr(r.added)}</span>, (r) => r.added),
    numCol('p', '% of added', (r) => <ShareCell value={r.added} total={tot} color="#2E8B57" />, (r) => r.added),
    numCol('l', 'Lost', (r) => (r.lost ? <span className="text-[#A03253]">{inr(r.lost)}</span> : <Muted />), (r) => r.lost),
    numCol('h', 'Hold', (r) => (r.hold ? <span className="text-[#9A6B2F]">{inr(r.hold)}</span> : <Muted />), (r) => r.hold),
    numCol('n', 'Net', (r) => <b className={r.net >= 0 ? 'text-pos-ink' : 'text-neg-ink'}>{signedInr(r.net)}</b>, (r) => r.net),
    numCol('np', 'Net %', (r) => <Signal small level={r.netPct >= 0.5 ? 'green' : r.netPct >= 0 ? 'amber' : 'red'}>{signedPct(r.netPct, 0)}</Signal>, (r) => r.netPct),
  ];
  return <Card title={title} hint={`${winLabel} · net % = net ÷ gross added`}><DataTable caption={title} columns={cols} rows={rows} rowKey={(r) => r.k} /></Card>;
}

export default function PipelinePage() {
  const s = useDashboard(); const o = s.view.opps;
  const m = useMemo(() => {
    const funnel = o.filter(isFunnel);
    const ageOf = (x: Opportunity) => { const d = pd(x.funnelDate || x.leadDate); return d ? monthsBetween(d, s.today) : null; };
    const matrix = Object.fromEntries(BUCKETS.map((b) => [b.key, { count: 0, value: 0, byStage: {} as Record<string, number> }]));
    let noDate = 0;
    funnel.forEach((x) => {
      const a = ageOf(x); if (a === null) { noDate++; return; }
      const b = BUCKETS.find((bb) => bb.test(a)); if (!b) return;
      const c = matrix[b.key]; c.count++; c.value += x.value || 0; c.byStage[x.stage] = (c.byStage[x.stage] || 0) + (x.value || 0);
    });
    const months = windowMonths(s); const set = new Set(months);
    const series = months.map((mk) => monthMovement(o, mk));
    const T = { add: sum(series, (x) => x.av), lost: sum(series, (x) => x.lv), hold: sum(series, (x) => x.hv) };
    // last completed activity per customer (matched by account name; the CRM export has no opportunity id)
    const lastAction = new Map<string, string>();
    s.data.activities.forEach((a) => { if (a.completed && a.account) { const k = accountKey(a.account); if ((lastAction.get(k) ?? '') < a.completed) lastAction.set(k, a.completed); } });
    const thresh = STALE_MIN[s.staleMin];
    const stale = [...o.filter(isOpenFunnel), ...o.filter(isHold)].map((x) => {
      const addedDate = x.funnelDate || x.leadDate; const daysAdded = daysBetween(pd(addedDate)!, s.today);
      const la = lastAction.get(accountKey(x.account)) ?? null;
      return { x, addedDate, daysAdded, la, daysIdle: la ? daysBetween(pd(la)!, s.today) : daysAdded, ageM: ageOf(x) };
    }).filter((r) => r.ageM !== null && r.ageM >= thresh).sort((a, b) => b.daysIdle - a.daysIdle);
    return { funnel, matrix, noDate, series, set, T, net: T.add - T.lost - T.hold, stale, funnelTotal: sum(funnel, (x) => x.value) };
  }, [s, o]);
  const winLabel = WINDOW_LABEL[s.pipeWin];
  const netCls = m.net >= 0 ? '#1E6B3F' : '#A6293F';

  const staleCols: Column<(typeof m.stale)[number]>[] = [
    { key: 'a', header: 'Account', sort: (r) => r.x.account, render: (r) => <><b>{r.x.account}</b><div className="text-[11px] text-ink-4">{r.x.rep} · {r.x.product}</div></> },
    { key: 'st', header: 'Stage', sort: (r) => r.x.stage, render: (r) => <StageBadge stage={r.x.stage} /> },
    numCol('d', 'Added on', (r) => <>{r.addedDate}<div className="text-[11px] text-ink-4">{r.daysAdded}d ago</div></>, (r) => r.daysAdded),
    numCol('age', 'Age', (r) => `${r.ageM!.toFixed(1)}m`, (r) => r.ageM ?? 0),
    numCol('la', 'Last actioned', (r) => r.la ?? <Signal small level="red">never</Signal>, (r) => r.la ?? ''),
    numCol('idle', 'Idle', (r) => <span className={`font-semibold ${r.daysIdle >= 60 ? 'text-neg-ink' : r.daysIdle >= 30 ? 'text-warn-ink' : ''}`}>{r.daysIdle}d</span>, (r) => r.daysIdle),
    numCol('v', 'Value', (r) => <b>{inr(r.x.value)}</b>, (r) => r.x.value),
  ];

  return (
    <>
      <KpiStrip />
      <Section><Grid cols={4}>
        {BUCKETS.map((b) => { const c = m.matrix[b.key];
          return (
            <div className="card" key={b.key}>
              <div className="kpi__label">{b.label}</div>
              <div className="kpi__value num !text-[23px]">{inr(c.value)}</div>
              <div className="kpi__sub">{c.count} deals · {pct(c.value / (m.funnelTotal || 1), 0)} of funnel</div>
              <div className="mt-2.5"><StackBar segs={FUNNEL_STAGES_WITH_HOLD.map((st) => ({ key: st, value: c.byStage[st] || 0, color: STAGE_COLOR[st] }))} /></div>
            </div>
          ); })}
      </Grid></Section>

      <Card className="section" title="Funnel value by stage × aging" hint="open funnel only · darker = higher value">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Funnel value by stage and age">
          <table className="tbl tbl--sm"><caption className="sr-only">Funnel value by stage and age bucket</caption>
            <thead><tr><th scope="col">Stage</th>{BUCKETS.map((b) => <th scope="col" key={b.key} className="r">{b.label}</th>)}<th scope="col" className="r">Total</th></tr></thead>
            <tbody>{FUNNEL_STAGES_WITH_HOLD.map((st) => { const vals = BUCKETS.map((b) => m.matrix[b.key].byStage[st] || 0); const mx = Math.max(1, ...vals);
              return <tr key={st}><td><StageBadge stage={st} /></td>{vals.map((v, i) => <td key={i} className="r num" style={{ background: heatColor(v, mx) }}>{v ? inr(v) : <Muted />}</td>)}<td className="r num"><b>{inr(sum(vals, (v) => v))}</b></td></tr>; })}</tbody>
            <tfoot><tr><td>Total</td>{BUCKETS.map((b) => <td key={b.key} className="r num"><b>{inr(m.matrix[b.key].value)}</b></td>)}<td className="r num"><b>{inr(m.funnelTotal)}</b></td></tr></tfoot>
          </table>
        </div>
        {m.noDate > 0 && <div className="hint mt-2">{m.noDate} funnel deals without a date are excluded.</div>}
      </Card>

      <Card className="section" title="Funnel movement — added vs deleted" hint={`green = funnel added · red = lost + on-hold · navy line = net · ${winLabel}`}
        actions={<SegmentedControl label="Movement window" value={s.pipeWin} options={WINDOW_OPTIONS} onChange={s.setPipeWin} />}>
        {m.series.length ? <DivergingBars ariaLabel="Funnel added versus lost and on hold by month" rows={m.series.map((x) => ({ label: monthLabel(x.m), added: x.av, lost: x.lv, hold: x.hv }))} /> : <div className="muted py-8 text-center">No movement in this window</div>}
        <Legend items={[{ label: 'Funnel added', color: '#2E8B57' }, { label: 'Lost', color: '#C9445F' }, { label: 'On-hold', color: '#E3A6B4' }, { label: 'Net growth', color: '#0B2545' }]} />
        <div className="hint mt-2">Added = funnel deals by CRM creation date (the export has no stage-entry date) · deleted = closed-lost by close date + on-hold.</div>
        <MiniGrid className="mt-3.5" cells={[
          { value: inr(m.T.add), label: `Gross added (${winLabel})`, color: '#1E6B3F' }, { value: inr(m.T.lost), label: 'Lost', color: '#A03253' }, { value: inr(m.T.hold), label: 'On-hold', color: '#9A6B2F' },
          { value: signedInr(m.net), label: 'Net growth', color: netCls }, { value: signedPct(m.T.add ? Math.abs(m.net) / m.T.add * Math.sign(m.net || 1) : 0, 0), label: 'Net %', color: netCls }]} />
      </Card>

      <Section><Grid cols={3}>
        <RatioTable title="Growth by salesperson" label="Salesperson" opps={o} keyFn={(x) => x.rep} set={m.set} winLabel={winLabel} />
        <RatioTable title="Growth by region" label="Region" opps={o} keyFn={(x) => x.region} set={m.set} winLabel={winLabel} />
        <RatioTable title="Growth by category" label="Category" opps={o} keyFn={(x) => x.cat} set={m.set} winLabel={winLabel} />
      </Grid></Section>

      <Card className="section" title="Stale funnel watchlist" hint="when added · last actioned via a completed activity for the same customer · days idle — most idle first"
        actions={<SegmentedControl<StaleMin> label="Minimum age" value={s.staleMin} onChange={s.setStaleMin} options={[{ value: 'all', label: 'All open' }, { value: '2', label: '2m+' }, { value: '4', label: '4m+' }, { value: '6', label: '6m+' }]} />}>
        <DataTable caption="Stale funnel watchlist" columns={staleCols} rows={m.stale} rowKey={(r, i) => `${r.x.potentialId}-${i}`} rowClass={(r) => (r.daysIdle >= 60 ? 'danger' : '')} maxHeight={520} pageSize={100} empty="No funnel deals in this ageing band 🎉" />
        <div className="hint mt-2">{m.stale.length} open funnel deals · idle = days since the last completed activity logged against the customer (matched by account name). Rows idle 60+ days are flagged red.</div>
      </Card>
    </>
  );
}
