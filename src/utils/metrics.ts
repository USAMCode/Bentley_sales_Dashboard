import {
  BENCH_L2F, FUNNEL_COVER_X, K4_GOAL, isFunnel, isLive, isOpenFunnel, isWon, traffic,
} from '@/constants';
import type { CurrentQuarter, Dataset, FilteredData, Filters, FYMode, Level } from '@/types';
import { conv, sum, uniq } from './aggregate';
import { daysBetween, FY, inRange, iso } from './dates';
import { pct, inr, int } from './format';

/** Everything a pure metric function needs. Built once per render by the dashboard context. */
export interface ViewState {
  data: Dataset; today: Date; fyMode: FYMode; conv: number; pipeWin: PipeWindow; staleMin: StaleMin;
  filters: Filters; view: FilteredData;
}
export type PipeWindow = '2m' | '6m' | '12m' | 'all';
export type StaleMin = 'all' | '2' | '4' | '6';

export function curQuarter(s: Pick<ViewState, 'today' | 'fyMode'>): CurrentQuarter {
  const info = FY.info(s.today, s.fyMode);
  const q = FY.quarters(info.fyStartYear, s.fyMode).find((x) => x.qNum === info.qNum)!;
  return { ...q, fyLabel: info.label, qLabel: info.qLabel };
}

/** Quota-holding reps currently in the rep filter (KRA targets apply to these only). */
export const quotaReps = (s: ViewState): string[] =>
  Object.keys(s.data.goals.reps).filter((r) => s.data.goals.reps[r].quota && (!s.filters.reps.length || s.filters.reps.includes(r)));

/** Invoiced revenue (K1 ground truth) in a date range, respecting rep / region / category filters. */
export function invoicedBetween(s: ViewState, start: Date, end: Date, rep?: string, catOverride?: string): number {
  const f = s.filters;
  return sum(
    s.data.billing.filter((b) =>
      inRange(b.invoiceDate || b.poDate, start, end) &&
      (rep ? b.rep === rep : !f.reps.length || f.reps.includes(b.rep)) &&
      (!f.regions.length || f.regions.includes(b.region)) &&
      (!f.cats.length || !b.cat || f.cats.includes(b.cat)) &&
      (catOverride === undefined || (b.cat || 'Other') === catOverride)),
    (b) => b.amount,
  );
}

export const overdueActivities = (s: ViewState) => s.view.acts.filter((a) => a.status === 'Open' && a.due < iso(s.today));

// ---------------------------------------------------------------- KPI strip
export function kpiStrip(s: ViewState) {
  const o = s.view.opps;
  const openFunnel = o.filter(isOpenFunnel);
  const c = conv(o);
  return {
    totalLeads: o.length, reachedFunnel: c.funnel, leadToFunnel: c.leadToFunnel,
    openFunnelValue: sum(openFunnel, (x) => x.value), openFunnelCount: openFunnel.length,
    weighted: sum(o.filter(isLive), (x) => x.value * x.prob),
    invoiced: sum(s.view.billing, (b) => b.amount), orders: s.view.billing.length,
    crmWon: o.filter(isWon).length, winRate: c.winRate,
    connects: sum(s.view.connectWeeks, (w) => w.total),
  };
}

// ---------------------------------------------------------------- forecast & plan
export function forecast(s: ViewState) {
  const o = s.view.opps;
  const q = curQuarter(s);
  const actual = conv(o);
  const leadToFunnel = actual.leadToFunnel || BENCH_L2F;
  const f = o.filter(isFunnel);
  const avgFunnelDeal = f.length ? sum(f, (x) => x.value) / f.length : 500000;
  const totalClosureGoal = sum(quotaReps(s), (r) => s.data.goals.reps[r].closure || 0);
  const totalWon = invoicedBetween(s, q.start, q.end);
  const balance = Math.max(0, totalClosureGoal - totalWon);
  const funnelReq = s.conv ? balance / s.conv : 0;
  const funnelDealsReq = Math.ceil(funnelReq / avgFunnelDeal) || 0;
  const leadsReq = Math.ceil(funnelDealsReq / leadToFunnel) || 0;
  const openFunnelVal = sum(o.filter(isOpenFunnel), (x) => x.value);
  return { conv: s.conv, leadToFunnel, avgFunnelDeal, totalClosureGoal, totalWon, balance, funnelReq, funnelDealsReq, leadsReq, openFunnelVal, funnelGap: Math.max(0, funnelReq - openFunnelVal), q };
}

export function plan(s: ViewState) {
  const o = s.view.opps;
  const q = curQuarter(s);
  const fc = forecast(s);
  const l2f = fc.leadToFunnel;
  const totLeads = o.length || 1;
  const callsPerLead = sum(s.view.callWeeks, (w) => w.total) / totLeads;
  const emailsPerLead = sum(s.view.emailWeeks, (w) => w.total) / totLeads;
  const checkinsPerLead = sum(s.view.checkinWeeks, (w) => w.total) / totLeads;
  const leadsQ = o.filter((x) => inRange(x.leadDate, q.start, q.end)).length;
  const leadsPending = Math.max(0, fc.leadsReq - leadsQ);
  return {
    ...fc, l2f, closureGoal: fc.totalClosureGoal, wonQ: fc.totalWon, leadsQ, leadsPending,
    callsReq: Math.ceil(leadsPending * callsPerLead), emailsReq: Math.ceil(leadsPending * emailsPerLead), checkinsReq: Math.ceil(leadsPending * checkinsPerLead),
    callsPerLead, emailsPerLead, checkinsPerLead, avgDeal: fc.avgFunnelDeal,
    funnelPending: Math.max(0, fc.funnelReq - fc.openFunnelVal), q,
  };
}

// ---------------------------------------------------------------- scorecard
export function quarterActuals(s: ViewState) {
  const q = curQuarter(s);
  const weeksElapsed = Math.max(1, Math.ceil(daysBetween(q.start, s.today) / 7));
  const goalRepNames = Object.keys(s.data.goals.reps).filter((r) => s.data.goals.reps[r].quota);
  const reps = uniq([...s.view.opps.map((o) => o.rep), ...goalRepNames]);
  const pace = (arr: { rep: string; week: string; total: number }[], rep: string) =>
    sum(arr.filter((w) => w.rep === rep && inRange(w.week, q.start, q.end)), (w) => w.total) / weeksElapsed;
  return reps.map((rep) => {
    const items = s.view.opps.filter((o) => o.rep === rep);
    const c = conv(items);
    const bills = s.data.billing.filter((b) => b.rep === rep);
    const g = s.data.goals.reps[rep];
    const info = s.data.reps.find((r) => r.name === rep);
    return {
      rep, exp: info?.exp, region: info?.region, goal: g,
      funnelAdded: sum(items.filter((o) => o.funnelDate && inRange(o.funnelDate, q.start, q.end)), (o) => o.value),
      won: sum(bills.filter((b) => inRange(b.invoiceDate || b.poDate, q.start, q.end)), (b) => b.amount),
      leadsQ: items.filter((o) => inRange(o.leadDate, q.start, q.end)).length,
      l2f: c.leadToFunnel,
      leadsCreated: s.data.leads.filter((l) => l.rep === rep && inRange(l.leadDate, q.start, q.end)).length,
      callsPace: pace(s.view.callWeeks, rep), emailsPace: pace(s.view.emailWeeks, rep),
      checkinsPace: pace(s.view.checkinWeeks, rep), connectsPace: pace(s.view.connectWeeks, rep),
      openFunnel: sum(items.filter(isOpenFunnel), (o) => o.value), weeksElapsed, q,
    };
  });
}
export type RepActuals = ReturnType<typeof quarterActuals>[number];

export interface ScoreMetric {
  key: string; label: string; code?: string; weight: number; desc: string;
  format: (n: number) => string; get: (a: RepActuals) => { actual: number; target: number };
}
export const SCORE_METRICS: ScoreMetric[] = [
  { key: 'k1', label: 'Revenue closed', code: 'K1', weight: 0.65, format: inr,
    desc: 'Rupee value of orders booked this quarter (invoice / PO date, from the order-loading workbook) against the rep’s quarterly closure target. Weighted 65% of the overall score.',
    get: (a) => ({ actual: a.won, target: a.goal?.closure || 0 }) },
  { key: 'k3', label: 'Funnel cover', code: 'K3', weight: 0.1, format: inr,
    desc: 'Open funnel value carried against 4× the quarterly closure target. The KRA asks every rep to hold at least 4× cover so the quarter does not depend on a single deal. Weighted 10%.',
    get: (a) => ({ actual: a.openFunnel, target: (a.goal?.closure || 0) * FUNNEL_COVER_X }) },
  { key: 'k4', label: 'Connects / week', code: 'K4', weight: 0.1, format: (n) => n.toFixed(1),
    desc: 'Distinct customers reached per week — completed visits plus connected calls, de-duplicated across both channels. Target ≥10 per week, 15 is stretch. Weighted 10%.',
    get: (a) => ({ actual: a.connectsPace, target: K4_GOAL }) },
  { key: 'l2f', label: 'Lead → funnel rate', weight: 0.08, format: (n) => pct(n, 0),
    desc: 'Share of this rep’s opportunities that progressed into an active funnel stage (Needs Analysis, Proposal, Negotiation or On Hold). Benchmark 40%. Weighted 8%.',
    get: (a) => ({ actual: a.l2f, target: BENCH_L2F }) },
  { key: 'calls', label: 'Calls / week', weight: 0.07, format: (n) => String(Math.round(n)),
    desc: 'Average calls logged per week this quarter against the rep’s call target from the goal sheet. Counts every logged call, including repeats. Weighted 7%.',
    get: (a) => ({ actual: a.callsPace, target: a.goal?.calls || 10 }) },
];
export const SCORE_INFO = [
  { key: 'leadsNew', label: 'New leads created', desc: 'Fresh leads this rep created in the CRM Leads module this quarter. Not scored — the goal sheet sets no lead target.', get: (a: RepActuals) => int(a.leadsCreated) },
  { key: 'funnelAdded', label: 'Funnel added', desc: 'Rupee value of opportunities this rep pushed into the funnel this quarter. Not scored directly — it feeds K3 funnel cover.', get: (a: RepActuals) => inr(a.funnelAdded) },
];

export interface RepScore {
  rep: string; exp?: string; region?: string; score: number; level: Level;
  metrics: Record<string, { actual: number; target: number; ratio: number; level: Level; metric: ScoreMetric }>;
  info: { key: string; label: string; desc: string; txt: string }[];
}
export function computeScores(s: ViewState) {
  const cards: RepScore[] = quarterActuals(s).filter((a) => a.goal?.quota).map((a) => {
    const metrics: RepScore['metrics'] = {};
    let acc = 0; let wsum = 0;
    for (const m of SCORE_METRICS) {
      const { actual, target } = m.get(a);
      const ratio = target ? actual / target : actual > 0 ? 1 : 0;
      metrics[m.key] = { actual, target, ratio, level: traffic(ratio).level, metric: m };
      acc += Math.min(1.1, ratio) * m.weight; wsum += m.weight;
    }
    const score = wsum ? acc / wsum : 0;
    return { rep: a.rep, exp: a.exp, region: a.region, metrics, score, level: traffic(score).level,
      info: SCORE_INFO.map((i) => ({ key: i.key, label: i.label, desc: i.desc, txt: i.get(a) })) };
  }).sort((x, y) => y.score - x.score);
  const summary = { green: 0, amber: 0, red: 0 };
  cards.forEach((c) => summary[c.level]++);
  return { cards, summary, q: curQuarter(s) };
}
