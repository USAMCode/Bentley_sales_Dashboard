import { useMemo } from 'react';
import { StackedBars } from '@/components/charts/StackedBars';
import { Delta, Signal, Tag } from '@/components/common/Badges';
import { Card, Grid, Section } from '@/components/common/Card';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { K4_GOAL, K4_STRETCH, traffic } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import type { WeekRoll } from '@/types';
import { sum, uniq } from '@/utils/aggregate';
import { daysBetween, inRange, monthLabel } from '@/utils/dates';
import { int, pct } from '@/utils/format';
import { curQuarter } from '@/utils/metrics';

function TrendCard({ title, map, recent, goalTotal, hint, color, secondary }: {
  title: string; map: Record<string, number>; recent: string[]; goalTotal?: number; hint?: string; color: string;
  secondary?: { label: string; value: string | number; hint: string };
}) {
  const avg = sum(recent, (w) => map[w] || 0) / (recent.length || 1);
  const t = goalTotal ? traffic(avg / goalTotal) : null;
  const cur = map[recent[recent.length - 1]] || 0; const prev = map[recent[recent.length - 2]] || 0; const d = prev ? (cur - prev) / prev : 0;
  const bar = t?.color ?? color;
  return (
    <Card title={title} hint={!goalTotal ? hint : undefined} actions={t ? <Signal level={t.level}>{t.label}</Signal> : undefined}>
      <div className="mb-2 flex flex-wrap gap-[22px]">
        <div><div className="minicell__l">Latest week</div><div className="num text-[22px] font-semibold">{cur}</div><Delta value={d}>{d >= 0 ? '▲' : '▼'} {pct(Math.abs(d), 0)} WoW</Delta></div>
        <div><div className="minicell__l">12-wk avg / wk</div><div className="num text-[22px] font-semibold">{Math.round(avg)}</div>{goalTotal && <div className="hint">team goal {goalTotal}/wk</div>}</div>
        {secondary && <div><div className="minicell__l">{secondary.label}</div><div className="num text-[22px] font-semibold">{secondary.value}</div><div className="hint">{secondary.hint}</div></div>}
      </div>
      <StackedBars ariaLabel={`${title}, last 12 weeks`} height={170} showTotals={false} yMax={goalTotal ? Math.max(goalTotal * 1.3, ...recent.map((w) => map[w] || 0)) : undefined}
        data={recent.map((w) => ({ label: `${monthLabel(w.slice(0, 7))}·${w.slice(6)}`, v: map[w] || 0 }))} series={[{ key: 'v', name: title, color: bar }]} valueFmt={int} />
      {goalTotal && <div className="hint mt-1.5">team K4 goal: {goalTotal} distinct connects/wk ({K4_GOAL} × active reps)</div>}
    </Card>
  );
}

export default function EngagementPage() {
  const s = useDashboard(); const { connectWeeks: conn, checkinWeeks: ci, callWeeks: cl } = s.view;
  const m = useMemo(() => {
    const reps = uniq([...conn, ...ci, ...cl].map((w) => w.rep)).sort();
    const weeks = uniq([...conn, ...ci, ...cl].map((w) => w.week)).sort(); const recent = weeks.slice(-12);
    const weekly = (rec: WeekRoll[], f: 'total' | 'unique') => { const o: Record<string, number> = {}; weeks.forEach((w) => (o[w] = 0)); rec.forEach((r) => { if (r.week in o) o[r.week] += r[f] || 0; }); return o; };
    const q = curQuarter(s); const elapsed = Math.max(1, Math.ceil(daysBetween(q.start, s.today) / 7));
    const rows = reps.map((r) => {
      const pace = (a: WeekRoll[], f: 'total' | 'unique') => sum(a.filter((w) => w.rep === r && inRange(w.week, q.start, q.end)), (w) => w[f]) / elapsed;
      const connPace = pace(conn, 'total');
      return { r, connPace, ratio: connPace / K4_GOAL, ciPace: pace(ci, 'total'), ciUni: pace(ci, 'unique'), clPace: pace(cl, 'total'), clUni: pace(cl, 'unique') };
    }).sort((a, b) => b.connPace - a.connPace);
    const ciTot = weekly(ci, 'total'); const clTot = weekly(cl, 'total');
    return { reps, recent, connW: weekly(conn, 'total'), ciUni: weekly(ci, 'unique'), clUni: weekly(cl, 'unique'), totalCi: sum(recent, (w) => ciTot[w]), totalCl: sum(recent, (w) => clTot[w]), q, rows };
  }, [conn, ci, cl, s]);

  const cols: Column<(typeof m.rows)[number]>[] = [
    { key: 'r', header: 'Salesperson', sort: (r) => r.r, render: (r) => <b>{r.r}</b> },
    numCol('c', <>Connects/wk<div className="text-[11px] font-normal normal-case">distinct customers</div></>, (r) => <><b>{r.connPace.toFixed(1)}</b><span className="muted">/{K4_GOAL}</span>{r.connPace >= K4_STRETCH && <Tag className="ml-1 !bg-[#EAF3EC] !text-[#2c7048]">stretch</Tag>}</>, (r) => r.connPace),
    { key: 'k', header: 'vs K4 goal', sort: (r) => r.ratio, render: (r) => <Signal level={traffic(r.ratio).level}>{pct(r.ratio, 0)}</Signal> },
    numCol('ci', <>Check-ins/wk<div className="text-[11px] font-normal normal-case">unique · logged</div></>, (r) => <>{r.ciUni.toFixed(1)} <span className="muted">· {r.ciPace.toFixed(1)}</span></>, (r) => r.ciUni),
    numCol('cl', <>Calls/wk<div className="text-[11px] font-normal normal-case">unique · logged</div></>, (r) => <>{r.clUni.toFixed(1)} <span className="muted">· {r.clPace.toFixed(1)}</span></>, (r) => r.clUni),
  ];
  const checkCols: Column<(typeof s.view.recentCheckins)[number]>[] = [
    { key: 'd', header: 'Date', sort: (k) => k.date, render: (k) => k.date, nowrap: true }, { key: 'r', header: 'Rep', sort: (k) => k.rep, render: (k) => k.rep },
    { key: 'a', header: 'Account', sort: (k) => k.account, render: (k) => <b>{k.account}</b> }, { key: 'g', header: 'Region', sort: (k) => k.region, render: (k) => k.region },
    { key: 'p', header: 'Purpose', render: (k) => k.purpose },
  ];
  return (
    <>
      <KpiStrip />
      <Section><Grid cols={3}>
        <TrendCard title="K4 · Distinct connects/wk" map={m.connW} recent={m.recent} goalTotal={K4_GOAL * (m.reps.length || 1)} color="#0E5D44" secondary={{ label: 'K4 target', value: `≥${K4_GOAL}/rep`, hint: `${K4_STRETCH} = stretch` }} />
        <TrendCard title="Check-ins (unique accounts)" map={m.ciUni} recent={m.recent} hint="distinct customers visited/wk" color="#0E5D44" secondary={{ label: 'Visits logged (12 wk)', value: m.totalCi, hint: 'incl. repeat visits' }} />
        <TrendCard title="Calls (unique accounts)" map={m.clUni} recent={m.recent} hint="distinct customers called/wk" color="#3D8CC9" secondary={{ label: 'Calls logged (12 wk)', value: m.totalCl, hint: 'incl. repeats & missed' }} />
      </Grid></Section>
      <Card className="section" title={`Per-rep engagement pace — ${m.q.qLabel}`} hint={`avg per week this quarter · K4 per goal sheet: ≥${K4_GOAL} distinct connects/wk (${K4_STRETCH} stretch)`}>
        <DataTable caption="Per-rep engagement pace" columns={cols} rows={m.rows} rowKey={(r) => r.r} dense={false} />
        <div className="hint mt-2">Connects = distinct customer accounts reached per week via completed visits + connected (non-missed) calls, de-duplicated across both channels. Calls to internal USAM numbers and untagged records are excluded. Joint OEM visits and Bentley-expert calls (the other K4 legs) are not identifiable in the CRM export.</div>
      </Card>
      <Card className="section" title="Recent check-ins" hint="field visits logged via CRM">
        <DataTable caption="Recent check-ins" columns={checkCols} rows={s.view.recentCheckins.slice().reverse()} rowKey={(_, i) => i} maxHeight={520} />
      </Card>
    </>
  );
}
