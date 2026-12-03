import { useMemo, useState } from 'react';
import { StackedBars } from '@/components/charts/StackedBars';
import { Legend, Muted, Signal } from '@/components/common/Badges';
import { Card, Grid, Section } from '@/components/common/Card';
import { SearchInput, SelectInput } from '@/components/common/Controls';
import { KpiCard } from '@/components/common/Kpi';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { useDashboard } from '@/context/DashboardContext';
import type { Activity } from '@/types';
import { sum, uniq } from '@/utils/aggregate';
import { daysBetween, iso, pd, weekStartOf } from '@/utils/dates';
import { int } from '@/utils/format';

const TYPES = [
  { k: 'Visit', c: '#0E5D44', f: (a: Activity) => a.type === 'Visit' || a.type === 'Meeting' },
  { k: 'Call · connected', c: '#3D8CC9', f: (a: Activity) => a.type === 'Call' && a.dir !== 'Missed' },
  { k: 'Call · missed', c: '#B4416A', f: (a: Activity) => a.type === 'Call' && a.dir === 'Missed' },
  { k: 'Task', c: '#B08968', f: (a: Activity) => a.type === 'Task' },
];
const external = (a: Activity) => !!a.account && !a.internal;
const typeTag = (a: Activity) => (a.type === 'Call' ? a.dir || 'Call' : a.type);
const duration = (a: Activity) => (a.type === 'Call' && a.mins ? (a.mins < 1 ? `${Math.round(a.mins * 60)} s` : `${a.mins.toFixed(1)} min`) : '');

export default function ActivitiesPage() {
  const s = useDashboard(); const today = iso(s.today);
  const [q, setQ] = useState(''); const [type, setType] = useState('');
  const m = useMemo(() => {
    const acts = s.view.acts.filter((a) => a.due <= today || a.status === 'Open');
    const done = acts.filter((a) => a.status === 'Completed');
    const visits = done.filter(TYPES[0].f); const calls = done.filter((a) => a.type === 'Call');
    const conn = calls.filter((a) => a.dir !== 'Missed'); const missed = calls.filter((a) => a.dir === 'Missed');
    const open = acts.filter((a) => a.status === 'Open'); const overdue = open.filter((a) => a.due < today);
    const uniqAccounts = uniq([...visits, ...conn].filter(external).map((a) => a.account.toLowerCase()));
    const dates = done.map((a) => a.completed).filter(Boolean).sort() as string[];
    const weeksSpan = dates.length ? Math.max(1, Math.ceil((daysBetween(pd(dates[0])!, pd(dates[dates.length - 1])!) + 1) / 7)) : 1;
    const byWeek: Record<string, Record<string, number>> = {};
    done.forEach((a) => { const d = pd(a.completed); if (!d) return; const ws = iso(weekStartOf(d)); const t = TYPES.find((x) => x.f(a)); if (t) (byWeek[ws] ??= {})[t.k] = (byWeek[ws][t.k] || 0) + 1; });
    const weekBars = Object.keys(byWeek).sort().slice(-16).map((w) => ({ label: w.slice(5), ...Object.fromEntries(TYPES.map((t) => [t.k, byWeek[w][t.k] || 0])) })) as ({ label: string } & Record<string, number | string>)[];
    const repRows = uniq(acts.map((a) => a.rep)).sort().map((r) => {
      const my = done.filter((a) => a.rep === r); const c = my.filter((a) => a.type === 'Call'); const v = my.filter(TYPES[0].f); const co = c.filter((a) => a.dir !== 'Missed');
      return { r, visits: v.length, out: c.filter((a) => a.dir === 'Outbound').length, inb: c.filter((a) => a.dir === 'Inbound').length, miss: c.filter((a) => a.dir === 'Missed').length,
        talk: sum(co, (a) => a.mins) / 60, tasks: my.filter((a) => a.type === 'Task').length, acc: uniq([...v, ...co].filter(external).map((a) => a.account.toLowerCase())).length,
        open: open.filter((a) => a.rep === r).length, od: overdue.filter((a) => a.rep === r).length, total: my.length };
    }).sort((a, b) => b.total - a.total);
    const log = [...done.filter((a) => a.type !== 'Call'), ...conn.filter(external)].sort((a, b) => (b.time || b.completed || '').localeCompare(a.time || a.completed || ''));
    return { done, visits, calls, conn, missed, open, overdue, uniqAccounts, weeksSpan, weekBars, repRows, log, talkHrs: sum(conn, (a) => a.mins) / 60, tasksDone: done.filter((a) => a.type === 'Task').length };
  }, [s, today]);

  const filteredLog = useMemo(() => { const t = q.trim().toLowerCase(); return m.log.filter((a) => (!type || typeTag(a) === type) && (!t || [a.account, a.notes, a.subject, a.rep].join(' ').toLowerCase().includes(t))); }, [m.log, q, type]);
  const sumBy = (f: (r: (typeof m.repRows)[number]) => number) => sum(m.repRows, f);

  const repCols: Column<(typeof m.repRows)[number]>[] = [
    { key: 'r', header: 'Rep', sort: (r) => r.r, render: (r) => <b>{r.r}</b>, footer: 'Total' },
    numCol('v', 'Visits', (r) => r.visits, (r) => r.visits, m.visits.length), numCol('o', 'Calls out', (r) => r.out, (r) => r.out, sumBy((r) => r.out)),
    numCol('i', 'Calls in', (r) => r.inb, (r) => r.inb, sumBy((r) => r.inb)), numCol('m', 'Missed', (r) => r.miss, (r) => r.miss, m.missed.length),
    numCol('t', 'Talk time', (r) => `${r.talk.toFixed(1)} h`, (r) => r.talk, `${m.talkHrs.toFixed(1)} h`), numCol('k', 'Tasks done', (r) => r.tasks, (r) => r.tasks, m.tasksDone),
    numCol('c', 'Customers', (r) => <b>{r.acc}</b>, (r) => r.acc, m.uniqAccounts.length),
    numCol('od', 'Open / overdue', (r) => <span className={r.od ? 'text-neg' : ''}>{r.open} / {r.od}</span>, (r) => r.od, `${m.open.length} / ${m.overdue.length}`),
  ];
  const logCols: Column<Activity>[] = [
    { key: 'd', header: 'Date', sort: (a) => a.completed || a.due, render: (a) => a.completed || a.due, nowrap: true },
    { key: 'r', header: 'Rep', sort: (a) => a.rep, render: (a) => a.rep },
    { key: 't', header: 'Type', sort: (a) => typeTag(a), render: (a) => <span className="muted">{typeTag(a)}</span> },
    { key: 'a', header: 'Account', sort: (a) => a.account, render: (a) => <>{a.account ? <b>{a.account}</b> : <Muted />}{a.internal && <span className="muted"> (internal)</span>}</> },
    { key: 'n', header: 'Notes / subject', render: (a) => <span className="text-xs text-ink-2">{a.notes || a.subject || ''}</span> },
    numCol('u', 'Duration', (a) => duration(a)),
  ];
  const openCols: Column<Activity>[] = [
    { key: 'd', header: 'Due', sort: (a) => a.due, render: (a) => a.due, nowrap: true }, { key: 'r', header: 'Rep', sort: (a) => a.rep, render: (a) => a.rep },
    { key: 't', header: 'Type', render: (a) => <span className="muted">{a.type}</span> }, { key: 'a', header: 'Account', sort: (a) => a.account, render: (a) => <b>{a.account || '—'}</b> },
    { key: 'n', header: 'Task', render: (a) => <span className="text-xs text-ink-2">{a.notes || a.subject}</span> },
    { key: 'o', header: '', render: (a) => (a.due < today ? <Signal small level="red">overdue</Signal> : null) },
  ];

  return (
    <>
      <KpiStrip />
      <Section><Grid cols={4}>
        <KpiCard label="Field visits" value={int(m.visits.length)} sub={`check-ins + completed meetings · ${(m.visits.length / m.weeksSpan).toFixed(1)}/wk`} />
        <KpiCard label="Calls connected" value={int(m.conn.length)} sub={`${int(m.calls.filter((a) => a.dir === 'Outbound').length)} out · ${int(m.calls.filter((a) => a.dir === 'Inbound').length)} in · ${int(m.missed.length)} missed · ${m.talkHrs.toFixed(0)} h talk`} />
        <KpiCard variant="brand" label="Unique customers reached" value={int(m.uniqAccounts.length)} sub="visits + connected calls · internal USAM excluded" />
        <KpiCard label="Open / overdue tasks" value={`${m.open.length} / ${m.overdue.length}`} valueStyle={{ color: m.overdue.length ? '#C9445F' : undefined }} sub={`${m.tasksDone} tasks completed · K5: 0 overdue`} />
      </Grid></Section>

      <Card className="section" title="Activity per week" hint={`last ${m.weekBars.length} weeks · stacked by type · current selection`}>
        {m.weekBars.length ? <StackedBars ariaLabel="Completed activity per week by type" data={m.weekBars} series={TYPES.map((t) => ({ key: t.k, color: t.c }))} valueFmt={int} height={240} /> : <div className="muted py-6 text-center">No activity in this period</div>}
        <Legend items={TYPES.map((t) => ({ label: t.k, color: t.c }))} />
      </Card>
      <Card className="section" title="Per-rep activity" hint="completed in period · customers = distinct accounts via visits + connected calls">
        <DataTable caption="Per-rep activity" columns={repCols} rows={m.repRows} rowKey={(r) => r.r} />
        <div className="hint mt-2">K4 (≥10 distinct connects/wk) pace per rep is on the Check-ins & Calls tab and the Employee Scorecard.</div>
      </Card>
      {m.open.length > 0 && (
        <Card className="section" title="Open tasks & meetings" hint={`K5 hygiene · ${m.overdue.length} overdue of ${m.open.length} open`}>
          <DataTable caption="Open tasks and meetings" columns={openCols} rows={m.open} rowKey={(_, i) => i} rowClass={(a) => (a.due < today ? 'danger' : '')} maxHeight={420} defaultSort={{ key: 'd', dir: 'asc' }} />
        </Card>
      )}
      <Card className="section" title="Activity log" hint={<>visits, meetings, tasks & connected customer calls — most recent first · <b>{filteredLog.length}</b> records</>}
        actions={<div className="flex flex-wrap gap-2"><SearchInput label="Search the activity log" value={q} onChange={setQ} placeholder="Search account, notes…" /><SelectInput label="Activity type" value={type} onChange={setType} options={['', 'Visit', 'Meeting', 'Task', 'Outbound', 'Inbound'].map((v) => ({ value: v, label: v || 'All types' }))} /></div>}>
        <DataTable caption="Activity log" columns={logCols} rows={filteredLog} rowKey={(_, i) => i} pageSize={150} maxHeight={520} />
        <div className="hint mt-2">Showing up to 150 rows — search or filter to narrow. Missed calls and internal USAM calls are counted above but left out of this log.</div>
      </Card>
    </>
  );
}
