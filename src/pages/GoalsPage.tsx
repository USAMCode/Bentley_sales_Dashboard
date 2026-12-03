import { useMemo } from 'react';
import { GroupedBars } from '@/components/charts/GroupedBars';
import { Gauge } from '@/components/charts/Gauge';
import { Signal } from '@/components/common/Badges';
import { Meter } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { MiniGrid } from '@/components/common/Kpi';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { traffic } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { sum, uniq } from '@/utils/aggregate';
import { daysBetween, FY, inRange } from '@/utils/dates';
import { inr, pct } from '@/utils/format';
import { forecast, invoicedBetween, plan, quarterActuals } from '@/utils/metrics';
import { Muted } from '@/components/common/Badges';

interface GoalRow { k: string; funnelGoal: number; closureGoal: number; funnelAdded: number; won: number; hasTarget: boolean }

function GoalTable({ title, label, rows, qLabel }: { title: string; label: string; rows: GoalRow[]; qLabel: string }) {
  const bal = (r: GoalRow) => Math.max(0, r.closureGoal - r.won);
  const cols: Column<GoalRow>[] = [
    { key: 'k', header: label, sort: (r) => r.k, render: (r) => <b>{r.k}</b>, footer: 'Total' },
    numCol('fg', 'Funnel goal', (r) => inr(r.funnelGoal), (r) => r.funnelGoal, inr(sum(rows, (r) => r.funnelGoal))),
    numCol('fa', 'Achieved', (r) => inr(r.funnelAdded), (r) => r.funnelAdded, inr(sum(rows, (r) => r.funnelAdded))),
    numCol('fp', '%', (r) => { if (!r.funnelGoal) return <Muted />; const fr = r.funnelAdded / r.funnelGoal; return <span className="inline-flex items-center gap-1.5"><Meter width={60} ratio={fr} level={traffic(fr).level} /> {pct(fr, 0)}</span>; }, (r) => (r.funnelGoal ? r.funnelAdded / r.funnelGoal : 0)),
    numCol('cg', 'Closure goal', (r) => inr(r.closureGoal), (r) => r.closureGoal, inr(sum(rows, (r) => r.closureGoal))),
    numCol('w', 'Won', (r) => <span className="text-pos-ink">{inr(r.won)}</span>, (r) => r.won, inr(sum(rows, (r) => r.won))),
    numCol('b', 'Balance', (r) => <b>{inr(bal(r))}</b>, bal, inr(Math.max(0, sum(rows, (r) => r.closureGoal) - sum(rows, (r) => r.won)))),
    { key: 's', header: 'Status', render: (r) => (r.closureGoal ? <Signal level={traffic(r.won / r.closureGoal).level}>{pct(r.won / r.closureGoal, 0)}</Signal> : <span className="muted">no target</span>) },
  ];
  return <Card title={title} hint={`${qLabel} · target vs achieved`}><DataTable caption={title} columns={cols} rows={rows} rowKey={(r) => r.k} /></Card>;
}

export default function GoalsPage() {
  const s = useDashboard();
  const m = useMemo(() => {
    const o = s.view.opps; const f = s.filters; const fc = forecast(s); const q = fc.q; const g = s.data.goals;
    const reps = uniq([...o.map((x) => x.rep), ...Object.keys(g.reps).filter((r) => g.reps[r].quota), ...s.data.billing.filter((b) => inRange(b.invoiceDate || b.poDate, q.start, q.end)).map((b) => b.rep)]).filter((r) => !f.reps.length || f.reps.includes(r));
    const cats = uniq([...s.data.cats, ...o.map((x) => x.cat), ...Object.keys(g.cats)]).filter((c) => c && (!f.cats.length || f.cats.includes(c)));
    const added = (items: typeof o) => sum(items.filter((x) => x.funnelDate && inRange(x.funnelDate, q.start, q.end)), (x) => x.value);
    const repRows: GoalRow[] = reps.map((r) => { const gr = g.reps[r]; return { k: r, funnelGoal: gr?.funnel || 0, closureGoal: gr?.closure || 0, hasTarget: !!gr?.quota, funnelAdded: added(o.filter((x) => x.rep === r)), won: invoicedBetween(s, q.start, q.end, r) }; }).filter((r) => r.hasTarget || r.funnelAdded || r.won);
    const catRows: GoalRow[] = cats.map((c) => ({ k: c, funnelGoal: g.cats[c]?.funnel || 0, closureGoal: g.cats[c]?.closure || 0, hasTarget: true, funnelAdded: added(o.filter((x) => x.cat === c)), won: invoicedBetween(s, q.start, q.end, undefined, c) })).filter((r) => r.closureGoal || r.funnelGoal || r.funnelAdded || r.won);
    const fyStart = FY.info(s.today, s.fyMode).fyStartYear - (f.period === 'pfy' ? 1 : 0);
    const qBars = FY.quarters(fyStart, s.fyMode).map((qq) => ({ label: qq.qLabel, goal: sum(Object.keys(g.reps).filter((r) => g.reps[r].quota), (r) => (g.reps[r].quarterlyL?.[qq.qNum - 1] || 0) * 100000), won: s.data.billing.reduce((t, b) => (inRange(b.invoiceDate || b.poDate, qq.start, qq.end) ? t + b.amount : t), 0) }));
    // per-rep back-worked plan
    const pl = plan(s); const weeksLeft = Math.max(1, Math.ceil(daysBetween(s.today, q.end) / 7));
    const planRows = quarterActuals(s).map((a) => {
      const bal = Math.max(0, (a.goal?.closure || 0) - a.won); const need = pl.conv ? bal / pl.conv : 0;
      const deals = Math.ceil(need / pl.avgDeal) || 0; const leadsNeed = Math.ceil(deals / (pl.l2f || 0.4)) || 0; const pend = Math.max(0, leadsNeed - a.leadsQ);
      const calls = Math.ceil(pend * pl.callsPerLead);
      return { rep: a.rep, bal, funnelNeed: need, pend, calls, emails: Math.ceil(pend * pl.emailsPerLead), checkins: Math.ceil(pend * pl.checkinsPerLead), callsPace: a.callsPace, reqWk: Math.ceil(calls / weeksLeft) };
    });
    return { fc, q, repRows, catRows, qBars, pl, planRows, weeksLeft };
  }, [s]);
  const { fc, pl } = m;
  const slider = (
    <div className="flex items-center gap-3.5">
      <input type="range" min={10} max={60} step={1} value={Math.round(s.conv * 100)} onChange={(e) => s.setConv(Number(e.target.value) / 100)} aria-label="Assumed funnel to won conversion" className="h-1 flex-1" />
      <div className="num min-w-[54px] text-right text-xl font-bold text-[#7FD1A8]" aria-live="polite">{Math.round(s.conv * 100)}%</div>
    </div>
  );
  const stat = (label: string, value: string | number, sub: string, green?: boolean) => (
    <div><div className="kpi__label !text-[#8FA2BC]">{label}</div><div className="num text-2xl font-semibold" style={green ? { color: '#7FD1A8' } : undefined}>{value}</div><div className="kpi__sub !text-[#B6C5D9]">{sub}</div></div>
  );
  const planCols: Column<(typeof m.planRows)[number]>[] = [
    { key: 'r', header: 'Salesperson', sort: (r) => r.rep, render: (r) => <b>{r.rep}</b> },
    numCol('b', 'Closure balance', (r) => inr(r.bal), (r) => r.bal), numCol('f', 'Funnel needed', (r) => inr(r.funnelNeed), (r) => r.funnelNeed),
    numCol('p', 'Leads pending', (r) => <b>{r.pend}</b>, (r) => r.pend), numCol('c', 'Calls needed', (r) => r.calls, (r) => r.calls), numCol('e', 'Emails needed', (r) => r.emails, (r) => r.emails),
    numCol('k', 'Check-ins needed', (r) => r.checkins, (r) => r.checkins), numCol('n', 'Calls/wk now', (r) => Math.round(r.callsPace), (r) => r.callsPace), numCol('q', 'Req calls/wk', (r) => r.reqWk, (r) => r.reqWk),
    { key: 's', header: 'Pace', render: (r) => { const t = traffic(r.reqWk ? r.callsPace / r.reqWk : 1); return <Signal level={t.level}>{t.label}</Signal>; } },
  ];

  return (
    <>
      <KpiStrip />
      <Card className="section" tone="navy" title={`Forecast calculator — what's needed to hit ${m.q.qLabel} closure goal`}>
        <Grid cols="7-5" className="items-center">
          <div>
            <div className="mb-1.5 text-xs text-[#B6C5D9]">Assumed funnel → won conversion</div>
            {slider}
            <div className="mt-[18px] grid grid-cols-2 gap-4 lg:grid-cols-4">
              {stat('Closure balance', inr(fc.balance), `of ${inr(fc.totalClosureGoal)} goal`)}
              {stat('Funnel value required', inr(fc.funnelReq), `at ${Math.round(s.conv * 100)}% conversion`, true)}
              {stat('New funnel deals needed', fc.funnelDealsReq, `avg ${inr(fc.avgFunnelDeal)}/deal`)}
              {stat('Leads required', fc.leadsReq, `at ${pct(fc.leadToFunnel, 0)} lead→funnel`)}
            </div>
          </div>
          <div className="text-center">
            <Gauge ratio={fc.totalClosureGoal ? fc.totalWon / fc.totalClosureGoal : 0} size={180} color="#7FD1A8" label="closure attained" textColor="#fff" labelColor="#B6C5D9" />
            <div className="kpi__sub mt-1 !text-[#B6C5D9]">{inr(fc.totalWon)} won of {inr(fc.totalClosureGoal)}</div>
            <div className="mt-2.5 text-xs text-[#B6C5D9]">Open funnel today: <b className="text-white">{inr(fc.openFunnelVal)}</b></div>
            <div className="mt-2">{fc.funnelGap > 0 ? <Signal level="amber">Need {inr(fc.funnelGap)} more open funnel</Signal> : <Signal level="green">Funnel sufficient ✓</Signal>}</div>
          </div>
        </Grid>
      </Card>

      <Section><Grid cols={2}>
        <GoalTable title="Goals by salesperson" label="Salesperson" rows={m.repRows} qLabel={m.q.qLabel} />
        <GoalTable title="Goals by product category" label="Category" rows={m.catRows} qLabel={m.q.qLabel} />
      </Grid></Section>

      <Card className="section !border-[#BFD0C9]" title="Back-worked activity plan — what each rep must do to close the gap"
        hint={`${m.q.qLabel} · closure goal → funnel → leads → activities at ${Math.round(pl.conv * 100)}% conversion · ${m.weeksLeft} weeks left`}>
        <MiniGrid className="mb-3.5" cells={[
          { value: inr(pl.balance), label: 'Closure balance (team)' }, { value: inr(pl.funnelReq), label: 'Funnel value required' },
          { value: inr(pl.funnelPending), label: 'Funnel still pending', color: pl.funnelPending ? '#A03253' : '#1E6B3F' }, { value: pl.leadsPending, label: 'Leads still pending' },
          { value: pl.callsReq, label: 'Calls needed' }, { value: pl.emailsReq, label: 'Emails needed' }, { value: pl.checkinsReq, label: 'Check-ins needed' }]} />
        <DataTable caption="Per-rep back-worked activity plan" columns={planCols} rows={m.planRows} rowKey={(r) => r.rep} />
        <div className="hint mt-2">Calls / emails / check-ins needed are back-worked from leads-pending using the historical activity-per-lead ratio ({pl.callsPerLead.toFixed(1)} calls, {pl.emailsPerLead.toFixed(1)} emails, {pl.checkinsPerLead.toFixed(1)} check-ins per lead). The CRM export has no email activity, so email figures are 0.</div>
      </Card>

      <Card className="section" title={`Closure goal vs achievement — ${s.filters.period === 'pfy' ? 'previous FY' : FY.info(s.today, s.fyMode).label}`} hint="quarterly · team total">
        <GroupedBars ariaLabel="Quarterly closure goal versus invoiced revenue" data={m.qBars} series={[{ key: 'goal', name: 'Closure goal', color: '#9DB2C9' }, { key: 'won', name: 'Won', color: '#2E8B57' }]} valueFmt={(n) => inr(n, { symbol: false })} />
        <div className="hint mt-2">Goals are from the FY26-27 KRA scorecard framework (v2). Won = invoiced orders from the order-loading workbook — not CRM funnel value.</div>
      </Card>
    </>
  );
}
