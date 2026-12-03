import { useMemo } from 'react';
import { DivergingBars } from '@/components/charts/DivergingBars';
import { TrendLines } from '@/components/charts/TrendLines';
import { Legend, StageBadge } from '@/components/common/Badges';
import { ShareCell } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { KpiCard, MiniGrid } from '@/components/common/Kpi';
import { SegmentedControl } from '@/components/common/Controls';
import { Signal, Tag } from '@/components/common/Badges';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { FUNNEL_STAGES_WITH_HOLD, STAGE_COLOR, isHold, isLost, isOpenFunnel, isWon } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import type { Opportunity } from '@/types';
import { sum, uniq } from '@/utils/aggregate';
import { monthKeyOf, monthLabel } from '@/utils/dates';
import { inr, int, pct, signedInr } from '@/utils/format';
import { monthMovement, windowMonths, WINDOW_LABEL } from '@/utils/movement';
import { WINDOW_OPTIONS } from './PipelinePage';

function AddedBy({ title, rows, winLabel }: { title: string; rows: { k: string; cnt: number; v: number }[]; winLabel: string }) {
  const tot = sum(rows, (r) => r.v) || 1;
  return (
    <Card title={title} hint={`funnel added · ${winLabel}`}>
      <table className="tbl tbl--sm"><caption className="sr-only">{title}</caption>
        <tbody>{rows.map((r) => <tr key={r.k}><td><b>{r.k}</b><div className="text-[11px] text-ink-4">{r.cnt} deal{r.cnt === 1 ? '' : 's'}</div></td><td className="r w-[120px]"><ShareCell value={r.v} total={tot} /></td><td className="r num w-[78px]"><b>{inr(r.v)}</b></td></tr>)}
          {!rows.length && <tr><td className="muted">No funnel added in this window.</td></tr>}</tbody>
      </table>
    </Card>
  );
}

export default function GrowthPage() {
  const s = useDashboard(); const o = s.view.opps;
  const winLabel = WINDOW_LABEL[s.pipeWin];
  const m = useMemo(() => {
    const months = windowMonths(s, true); const set = new Set(months);
    const series = months.map((mk) => monthMovement(o, mk));
    const T = { av: sum(series, (x) => x.av), lv: sum(series, (x) => x.lv), hv: sum(series, (x) => x.hv), add: sum(series, (x) => x.added.length), lost: sum(series, (x) => x.lost.length), susp: sum(series, (x) => x.suspects.length) };
    const net = T.av - T.lv - T.hv;
    const entered = o.filter((x) => x.funnelDate && set.has(monthKeyOf(x.funnelDate) ?? ''));
    const grp = (fn: (x: Opportunity) => string) => uniq(entered.map(fn)).map((k) => { const it = entered.filter((x) => fn(x) === k); return { k, cnt: it.length, v: sum(it, (x) => x.value) }; }).filter((r) => r.v > 0).sort((a, b) => b.v - a.v);
    const board = uniq(entered.map((x) => x.rep)).map((r) => {
      const add = entered.filter((x) => x.rep === r);
      const lost = sum(o.filter((x) => x.rep === r && isLost(x) && set.has(monthKeyOf(x.closeDate) ?? '')), (x) => x.value);
      const hold = sum(o.filter((x) => x.rep === r && isHold(x) && set.has(monthKeyOf(x.funnelDate) ?? '')), (x) => x.value);
      const av = sum(add, (x) => x.value); return { r, cnt: add.length, av, net: av - lost - hold };
    }).filter((b) => b.cnt || b.av).sort((a, b) => b.av - a.av);
    const stageRows = FUNNEL_STAGES_WITH_HOLD.map((st) => ({ st, now: o.filter((x) => x.stage === st), ent: entered.filter((x) => x.stage === st).length }));
    return { series, T, net, netPct: T.av ? net / T.av : 0, conv: T.susp ? T.add / T.susp : 0, board, boardTot: sum(board, (b) => b.av), byCat: grp((x) => x.cat), byRegion: grp((x) => x.region), stageRows, openTot: sum(o.filter(isOpenFunnel), (x) => x.value) || 1 };
  }, [s, o]);
  const last = m.series[m.series.length - 1]; const prev = m.series[m.series.length - 2];
  const mom = last && prev && prev.av ? (last.av - prev.av) / prev.av : null;
  const netLvl = m.netPct >= 0.5 ? 'green' : m.netPct >= 0 ? 'amber' : 'red';
  const wonAll = o.filter(isWon); const lostAll = o.filter(isLost);

  const boardCols: Column<(typeof m.board)[number]>[] = [
    { key: 'i', header: '#', render: (_, i) => <span className="muted">{i + 1}</span> },
    { key: 'r', header: 'Rep', sort: (b) => b.r, render: (b, i) => <><b>{b.r}</b>{i === 0 && <Tag className="ml-1 !bg-brand-tint !text-brand">▲ top</Tag>}</> , footer: 'All reps' },
    numCol('c', 'Deals added', (b) => b.cnt, (b) => b.cnt, m.T.add),
    { key: 'v', header: 'Value added', sort: (b) => b.av, render: (b, i) => <div className="flex items-center gap-[7px]"><span className="inline-block h-1.5 w-[120px] overflow-hidden rounded-full bg-surface-3"><i className="block h-full rounded-full" style={{ width: `${(b.av / (m.board[0]?.av || 1)) * 100}%`, background: i === 0 ? '#0E5D44' : '#3D8CC9' }} /></span><span className="num font-semibold">{inr(b.av)}</span></div>, footer: <b className="num">{inr(m.T.av)}</b> },
    numCol('s', 'Share', (b) => pct(m.boardTot ? b.av / m.boardTot : 0, 0), (b) => b.av, '100%'),
    numCol('n', 'Net', (b) => <b className={b.net >= 0 ? 'text-pos-ink' : 'text-neg-ink'}>{signedInr(b.net)}</b>, (b) => b.net, <b className={m.net >= 0 ? 'text-pos-ink' : 'text-neg-ink'}>{signedInr(m.net)}</b>),
  ];

  return (
    <>
      <Grid cols={5} className="mt-3.5">
        <KpiCard variant="brand" label="Funnel added" value={inr(m.T.av)} sub={`${m.T.add} deals entered · ${winLabel}`} />
        <KpiCard label="Funnel lost" value={inr(m.T.lv)} valueStyle={{ color: '#A03253' }} sub={`${m.T.lost} closed lost${m.T.hv ? ` · +${inr(m.T.hv)} on hold` : ''}`} />
        <KpiCard label="Net funnel growth" value={signedInr(m.net)} valueStyle={{ color: m.net >= 0 ? '#1E6B3F' : '#A6293F' }} sub={<Signal small level={netLvl}>{pct(Math.abs(m.netPct), 0)} of gross added kept</Signal>} />
        <KpiCard label="New prospects / suspects" value={int(m.T.susp)} sub={`${m.T.add} qualified into funnel · ${pct(m.conv, 0)} conversion`} />
        <KpiCard variant="navy" label="Latest month" value={last ? inr(last.av) : '—'} sub={last ? <>{monthLabel(last.m)}{mom !== null && <span style={{ color: mom >= 0 ? '#8Fe3b3' : '#f2a6b8' }}> · {mom >= 0 ? '▲' : '▼'} {pct(Math.abs(mom), 0)} vs prior</span>}</> : ''} />
      </Grid>

      <Card className="section" title="Is the funnel growing?" hint="funnel added (green, ↑) vs lost + on-hold (red, ↓) · navy line = net movement"
        actions={<SegmentedControl label="Window" value={s.pipeWin} options={WINDOW_OPTIONS} onChange={s.setPipeWin} />}>
        <DivergingBars ariaLabel="Monthly funnel movement" rows={m.series.map((x) => ({ label: monthLabel(x.m), added: x.av, lost: x.lv, hold: x.hv }))} />
        <Legend items={[{ label: 'Funnel added', color: '#2E8B57' }, { label: 'Closed lost', color: '#C9445F' }, { label: 'On hold', color: '#E3A6B4' }, { label: 'Net movement', color: '#0B2545' }]} />
      </Card>

      <Section><Grid cols="7-5">
        <Card title="Feeding the funnel" hint="new suspects created vs prospects qualified into funnel — monthly count">
          <TrendLines ariaLabel="Suspects added versus prospects reaching funnel" data={m.series.map((x) => ({ label: monthLabel(x.m), susp: x.suspects.length, prosp: x.added.length }))}
            series={[{ key: 'susp', name: 'Suspects added (new opportunities)', color: '#3D8CC9' }, { key: 'prosp', name: 'Prospects (reached funnel)', color: '#0E5D44' }]} />
          <MiniGrid className="mt-3" cells={[{ value: int(m.T.susp), label: 'Suspects added' }, { value: int(m.T.add), label: 'Reached funnel' }, { value: pct(m.conv, 0), label: 'Qualification rate', color: m.conv >= 0.5 ? '#1E6B3F' : m.conv >= 0.3 ? '#8A6418' : '#A6293F' }]} />
        </Card>
        <Card title="Funnel movement by stage" hint={`where the funnel sits now · entered = deals that reached funnel in ${winLabel}`}>
          <table className="tbl tbl--sm"><caption className="sr-only">Funnel by stage</caption>
            <thead><tr><th scope="col">Stage</th><th scope="col" className="r">Deals now</th><th scope="col" className="r">Value now</th><th scope="col" className="r">Share</th><th scope="col" className="r">Entered</th></tr></thead>
            <tbody>
              {m.stageRows.map((r) => <tr key={r.st}><td><StageBadge stage={r.st} /></td><td className="r num">{r.now.length}</td><td className="r num"><b>{inr(sum(r.now, (x) => x.value))}</b></td><td className="r"><ShareCell value={sum(r.now, (x) => x.value)} total={m.openTot} color={STAGE_COLOR[r.st]} /></td><td className="r num text-pos-ink">{r.ent ? `+${r.ent}` : '—'}</td></tr>)}
              <tr><td><StageBadge stage="Closed Won" /> <span className="text-[11px] text-ink-4">outcome</span></td><td className="r num">{wonAll.length}</td><td className="r num"><b>{inr(sum(wonAll, (x) => x.value))}</b></td><td className="r muted">—</td><td className="r muted">—</td></tr>
              <tr><td><StageBadge stage="Closed Lost" /> <span className="text-[11px] text-ink-4">outcome</span></td><td className="r num">{lostAll.length}</td><td className="r num"><b>{inr(sum(lostAll, (x) => x.value))}</b></td><td className="r muted">—</td><td className="r num text-[#A03253]">{m.T.lost ? `−${m.T.lost}` : '—'}</td></tr>
            </tbody>
          </table>
        </Card>
      </Grid></Section>

      <Card className="section" title="Who's building the funnel" hint={`funnel value added by rep · ${winLabel} · ranked by contribution`}>
        <DataTable caption="Funnel value added by rep" columns={boardCols} rows={m.board} rowKey={(b) => b.r} dense />
      </Card>
      <Section><Grid cols={2}><AddedBy title="Added by category" rows={m.byCat} winLabel={winLabel} /><AddedBy title="Added by region" rows={m.byRegion} winLabel={winLabel} /></Grid></Section>
    </>
  );
}
