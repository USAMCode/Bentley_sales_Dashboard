import { useMemo } from 'react';
import { FunnelSteps } from '@/components/charts/FunnelSteps';
import { Signal, StageBadge } from '@/components/common/Badges';
import { ShareCell } from '@/components/common/Bars';
import { AttentionList } from '@/components/common/States';
import { Card, Grid, Section } from '@/components/common/Card';
import { HealthCard } from '@/components/dashboard/HealthCard';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { ALL_STAGES, K4_GOAL, K4_STRETCH, STAGE_COLOR, STAGE_FLOW, FUNNEL_COVER_X, isOpenFunnel } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { sum, uniq } from '@/utils/aggregate';
import { daysBetween, FY, inRange, monthsBetween, pd } from '@/utils/dates';
import { inr, int, pct } from '@/utils/format';
import { curQuarter, invoicedBetween, overdueActivities, quotaReps } from '@/utils/metrics';
import { funnelWithoutNextStep } from '@/utils/insights';

export default function CommandCenterPage() {
  const s = useDashboard();
  const m = useMemo(() => {
    const o = s.view.opps; const q = curQuarter(s);
    const invoicedQ = invoicedBetween(s, q.start, q.end);
    const closureTarget = sum(quotaReps(s), (r) => s.data.goals.reps[r].closure || 0);
    const openVal = sum(o.filter(isOpenFunnel), (x) => x.value);
    const funnelCover = closureTarget ? openVal / closureTarget : 0;
    const inQ = (w: { week: string }) => inRange(w.week, q.start, q.end);
    const ciQ = s.view.connectWeeks.filter(inQ); const callQ = s.view.callWeeks.filter(inQ);
    const weeksElapsed = Math.max(1, Math.ceil(daysBetween(q.start, s.today) / 7));
    const activeReps = Math.max(1, uniq(ciQ.map((w) => w.rep)).length);
    const rank = (st: string) => STAGE_FLOW.indexOf(st as never);
    const reached = STAGE_FLOW.map((_, i) => o.filter((x) => rank(x.stage) >= i).length);
    const steps = STAGE_FLOW.map((st, i) => ({ label: st, value: reached[i], color: STAGE_COLOR[st], sub: `${int(reached[i])} · ${pct(reached[0] ? reached[i] / reached[0] : 0, 0)}` }));
    const stageRows = ALL_STAGES.map((st) => { const items = o.filter((x) => x.stage === st); return { st, count: items.length, value: sum(items, (x) => x.value), weighted: sum(items, (x) => x.value * x.prob) }; }).filter((r) => r.count);
    const stale = o.filter((x) => isOpenFunnel(x) && x.funnelDate && monthsBetween(pd(x.funnelDate)!, s.today) >= 4).sort((a, b) => b.value - a.value);
    return {
      q, invoicedQ, closureTarget, openVal, funnelCover, weeksElapsed, goalReps: quotaReps(s).length,
      ciPerRepWeek: sum(ciQ, (w) => w.total) / weeksElapsed / activeReps,
      callPerWeek: callQ.length ? sum(callQ, (w) => w.total) / weeksElapsed : 0,
      steps, reached, stageRows, totalValue: sum(o, (x) => x.value), totalWeighted: sum(o, (x) => x.value * x.prob), n: o.length,
      overdue: overdueActivities(s), stale, noNext: funnelWithoutNextStep(s).sort((a, b) => b.value - a.value),
    };
  }, [s]);

  const stageCols: Column<(typeof m.stageRows)[number]>[] = [
    { key: 'st', header: 'Stage', render: (r) => <StageBadge stage={r.st} />, footer: 'Total' },
    numCol('count', 'Count', (r) => r.count, undefined, m.n),
    numCol('value', 'Value', (r) => inr(r.value), undefined, inr(m.totalValue)),
    numCol('share', '% of total', (r) => <ShareCell value={r.value} total={m.totalValue} color={STAGE_COLOR[r.st]} />, undefined, '100%'),
    numCol('weighted', 'Weighted', (r) => <span className="muted">{inr(r.weighted)}</span>, undefined, inr(m.totalWeighted)),
  ];
  const lvl = (n: number, warn: 'amber' | 'red') => (n ? warn : 'green') as 'amber' | 'red' | 'green';
  const range = `${m.q.start.toLocaleDateString('en-US', { month: 'short' })}–${m.q.end.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })}`;

  return (
    <>
      <KpiStrip />
      <Section title={`Quarter health — ${FY.info(s.today, s.fyMode).qLabel} · KRA scorecard KPIs`}
        description={`${FY.label(s.fyMode)} · ${range} · ${m.weeksElapsed} weeks elapsed · targets from FY26-27 KRA sheet (${m.goalReps} quota reps in view)`}>
        <Grid cols={4}>
          <HealthCard title="K1 · Invoiced vs target" ratio={m.closureTarget ? m.invoicedQ / m.closureTarget : 0} actual={inr(m.invoicedQ)} target={inr(m.closureTarget)} sub="invoiced orders this quarter vs KRA quarterly target" />
          <HealthCard title="K3 · Funnel cover" ratio={m.funnelCover / FUNNEL_COVER_X} actual={inr(m.openVal)} target={inr(m.closureTarget * FUNNEL_COVER_X)} sub={`${m.funnelCover.toFixed(1)}× cover · KRA target ≥${FUNNEL_COVER_X}× quarter target`} />
          <HealthCard title="K4 · Connects / rep / wk" ratio={m.ciPerRepWeek / K4_GOAL} actual={m.ciPerRepWeek.toFixed(1)} target={String(K4_GOAL)} sub={`distinct customers reached per rep per week (visits + calls) · ≥${K4_GOAL} (${K4_STRETCH} stretch)`} />
          <Card title="Calls / week (team)" className="text-center">
            <div className="flex h-[102px] items-center justify-center"><span className="num text-[44px] font-semibold">{int(m.callPerWeek)}</span></div>
            <div className="kpi__sub mt-2">logged calls per week this quarter</div>
            <div className="hint">CRM call volume · no separate KRA target (part of K4)</div>
          </Card>
        </Grid>
      </Section>

      <Section><Grid cols="7-5">
        <Card title="Pipeline funnel" hint="count reaching each stage · current selection">
          <FunnelSteps steps={m.steps} />
          <div className="hint mt-2">Lead→Funnel {pct(m.reached[0] ? m.reached[2] / m.reached[0] : 0, 0)} · Funnel→Won {pct(m.reached[2] ? m.reached[5] / m.reached[2] : 0, 0)}</div>
        </Card>
        <Card title="Stage-wise value" hint="value & weighted">
          <DataTable caption="Value by pipeline stage" columns={stageCols} rows={m.stageRows} rowKey={(r) => r.st} />
        </Card>
      </Grid></Section>

      <Section title="Needs attention" description="items management should action during review">
        <Grid cols={3}>
          <Card title="Overdue activities" actions={<Signal level={lvl(m.overdue.length, 'red')}>{m.overdue.length}</Signal>}>
            <div className="hint mb-2">Open activities whose due date is in the past — not actioned.</div>
            <AttentionList empty="None 🎉" items={m.overdue.slice(0, 8).map((a) => ({ main: a.account, sub: `${a.rep} · ${a.type}`, right: a.due, red: true }))} />
          </Card>
          <Card title="Stale funnel (4m+)" actions={<Signal level={lvl(m.stale.length, 'amber')}>{m.stale.length}</Signal>}>
            <div className="hint mb-2">Open funnel with no movement for 4+ months.</div>
            <AttentionList empty="None" items={m.stale.slice(0, 8).map((x) => ({ main: x.account, sub: `${x.rep} · ${x.product}`, right: inr(x.value) }))} />
          </Card>
          <Card title="Funnel without open activity" actions={<Signal level={lvl(m.noNext.length, 'amber')}>{m.noNext.length}</Signal>}>
            <div className="hint mb-2">Every funnel should have a next open activity scheduled for the customer.</div>
            <AttentionList empty="All covered ✓" items={m.noNext.slice(0, 8).map((x) => ({ main: x.account, sub: `${x.rep} · ${x.stage}`, right: inr(x.value) }))} />
          </Card>
        </Grid>
      </Section>
    </>
  );
}
