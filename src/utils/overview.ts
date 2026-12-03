import { isOpenFunnel, traffic } from '@/constants';
import type { Level } from '@/types';
import { accountKey, aggArr, conv, sum, uniq } from './aggregate';
import { daysBetween, FY, iso, monthKey, monthLabel, pd } from './dates';
import { inr } from './format';
import { oppsIgnoringPeriod } from './filters';
import type { ViewState } from './metrics';

const pctTxt = (p: number | null) => (p == null ? '—' : (p * 100).toFixed(p > 0 && p < 0.1 ? 1 : 0) + '%');

/** KRA target for any window = each KRA quarter's target × share of that quarter's days inside the window. */
export function targetContext(s: ViewState) {
  const f = s.filters;
  let na: string | null = f.cats.length ? 'Targets are set per person, not per product line' : null;
  const kq = FY.quarters(2026, 'usam');
  const win = s.view.win ?? { start: kq[0].start, end: kq[3].end };
  const overlap = (q: { start: Date; end: Date }, a: Date, b: Date) => {
    const st = Math.max(+q.start, +a); const en = Math.min(+q.end, +b);
    return en < st ? 0 : (daysBetween(new Date(st), new Date(en)) + 1) / (daysBetween(q.start, q.end) + 1);
  };
  const todayEnd = new Date(Math.min(+win.end, +s.today));
  const roster: Record<string, string> = {};
  s.data.reps.forEach((r) => (roster[r.name] = r.region));
  const forRep = (r: string) => {
    const g = s.data.goals.reps[r];
    if (na || !g || !g.quota) return { full: 0, toDate: 0 };
    const ql = (g.quarterlyL || []).map((x) => x * 1e5);
    return {
      full: kq.reduce((t, q, i) => t + (ql[i] || 0) * overlap(q, win.start, win.end), 0),
      toDate: kq.reduce((t, q, i) => t + (ql[i] || 0) * overlap(q, win.start, todayEnd), 0),
    };
  };
  const inScope = (r: string) => (!f.reps.length || f.reps.includes(r)) && (!f.regions.length || f.regions.includes(roster[r]));
  const reps = Object.keys(s.data.goals.reps).filter((r) => s.data.goals.reps[r].quota && inScope(r));
  const full = sum(reps, (r) => forRep(r).full);
  const toDate = sum(reps, (r) => forRep(r).toDate);
  if (!na && !full) na = 'No KRA target falls in this period (targets start Apr 2026)';
  const w = s.view.win;
  const partial = !na && !!w && (w.start < kq[0].start || w.end > kq[3].end);
  const inKRA = (b: { invoiceDate: string; poDate: string }) => { const d = pd(b.invoiceDate || b.poDate); return !!d && d >= kq[0].start && d <= kq[3].end; };
  return { na, forRep, quotaReps: reps, full, toDate, partial, inKRA };
}

const repFirstTokens = (s: ViewState) => new Set(s.data.reps.map((r) => r.name.toLowerCase().split(/[\s./]+/)[0]).filter((t) => t.length > 2));
/** Normalise the order sheet's free-text "Lead source" into reporting buckets. */
export function businessSource(v: string, repFirst: Set<string>): string {
  const x = String(v || '').trim();
  if (/^bentley/i.test(x)) return 'Bentley (OEM)';
  if (/^existing/i.test(x)) return 'Existing Customer';
  if (/^new customer/i.test(x)) return 'New Customer';
  if (/^marketing/i.test(x)) return 'Marketing';
  if (x === 'LC') return 'LC';
  if (x === 'BD') return 'BD';
  if (repFirst.has(x.toLowerCase().split(/[\s./]+/)[0])) return 'Salesperson generated';
  return 'Other';
}

export interface FocusPoint { lv: Level; text: string }

export function buildOverview(s: ViewState) {
  const f = s.filters; const o = s.view.opps; const win = s.view.win;
  const bills = s.view.billing;
  const rev = sum(bills, (b) => b.amount);
  const T = targetContext(s);
  const openOpps = o.filter(isOpenFunnel);
  const pipe = sum(openOpps, (x) => x.value);
  const cv = conv(o);

  // customers: unique accounts, new vs existing
  const firstBill: Record<string, string> = {};
  s.data.billing.forEach((b) => { const k = accountKey(b.account); const d = b.invoiceDate || b.poDate || ''; if (k && d && (!firstBill[k] || d < firstBill[k])) firstBill[k] = d; });
  const startIso = win ? iso(win.start) : null;
  const cust: Record<string, { rev: number; flag: boolean }> = {};
  bills.forEach((b) => {
    const k = accountKey(b.account); if (!k) return;
    const c = (cust[k] ??= { rev: 0, flag: false });
    c.rev += b.amount;
    if (b.newRenewal === 'Renewal' || b.leadSource === 'Existing Customer') c.flag = true;
  });
  let nNew = 0, nEx = 0, rNew = 0, rEx = 0;
  Object.entries(cust).forEach(([k, c]) => {
    const ex = c.flag || (startIso && firstBill[k] && firstBill[k] < startIso);
    if (ex) { nEx++; rEx += c.rev; } else { nNew++; rNew += c.rev; }
  });
  const nCust = nNew + nEx;

  const revT = T.partial ? sum(bills.filter(T.inKRA), (b) => b.amount) : rev;
  const ach = T.full ? revT / T.full : null;
  const pace = T.toDate ? revT / T.toDate : null;
  const paceLevel: Level = pace != null ? traffic(pace).level : 'amber';
  const balance = Math.max(0, T.full - revT);
  const cover = balance ? pipe / balance : null;

  const notes: string[] = [];
  if (f.sources.length) notes.push('Source filter uses the CRM Funnel Source, so it changes leads and pipeline only. Revenue by source is shown in Business by source.');
  if (f.stages.length || f.custTypes.length) notes.push('Stage / customer-type filters from other tabs are active (pipeline & leads only). Reset to clear.');

  // funnel intake: unique customers entering funnel per month
  const curKey = monthKey(s.today);
  const months: string[] = [];
  if (win) { const c = new Date(win.start.getFullYear(), win.start.getMonth(), 1); while (c <= win.end && monthKey(c) <= curKey) { months.push(monthKey(c)); c.setMonth(c.getMonth() + 1); } }
  else { const c = new Date(s.today.getFullYear(), s.today.getMonth() - 11, 1); for (let i = 0; i < 12; i++) { months.push(monthKey(c)); c.setMonth(c.getMonth() + 1); } }
  const firstFun: Record<string, string> = {}; const byM: Record<string, Set<string>> = {};
  oppsIgnoringPeriod(s.data, f).forEach((x) => {
    const k = accountKey(x.account); const d = pd(x.funnelDate); if (!k || !d) return;
    const m = monthKey(d);
    if (!firstFun[k] || m < firstFun[k]) firstFun[k] = m;
    (byM[m] ??= new Set()).add(k);
  });
  const intake = months.map((m) => {
    const set = byM[m] ?? new Set<string>(); let first = 0;
    set.forEach((k) => { if (firstFun[k] === m) first++; });
    return { m, label: monthLabel(m), total: set.size, first, returning: set.size - first };
  });
  const periodSet = new Set<string>(); months.forEach((m) => byM[m]?.forEach((k) => periodSet.add(k)));
  const firstInPeriod = Object.keys(firstFun).filter((k) => months.includes(firstFun[k])).length;

  // personnel
  const repSet = uniq([...bills.map((b) => b.rep), ...o.map((x) => x.rep), ...T.quotaReps]).filter(Boolean);
  const people = repSet.map((r) => {
    const rb = bills.filter((b) => b.rep === r); const ro = o.filter((x) => x.rep === r); const t = T.forRep(r);
    return { name: r, rev: sum(rb, (b) => b.amount), revT: T.partial ? sum(rb.filter(T.inKRA), (b) => b.amount) : sum(rb, (b) => b.amount), target: t.full, toDate: t.toDate, opps: ro.length, pipe: sum(ro.filter(isOpenFunnel), (x) => x.value), other: false };
  }).filter((x) => x.rev || x.target || x.pipe || x.opps).sort((a, b) => b.rev - a.rev || b.target - a.target || b.pipe - a.pipe);
  const SHOW = 9;
  const shown = people.slice(0, SHOW);
  const rest = people.slice(SHOW);
  if (rest.length) shown.push({ name: `Others (${rest.length})`, rev: sum(rest, (x) => x.rev), revT: sum(rest, (x) => x.revT), target: sum(rest, (x) => x.target), toDate: sum(rest, (x) => x.toDate), opps: sum(rest, (x) => x.opps), pipe: sum(rest, (x) => x.pipe), other: true });

  // revenue vs pipeline by product line / region
  const mix = (key: 'cat' | 'region') => uniq([...bills.map((b) => b[key] || 'Other'), ...openOpps.map((x) => x[key] || 'Other')]).map((k) => ({
    key: k, rev: sum(bills.filter((b) => (b[key] || 'Other') === k), (b) => b.amount), pipe: sum(openOpps.filter((x) => (x[key] || 'Other') === k), (x) => x.value),
  })).sort((a, b) => b.rev - a.rev || b.pipe - a.pipe);

  const repFirst = repFirstTokens(s);
  const bs: Record<string, { key: string; rev: number; n: number; raw: Set<string> }> = {};
  bills.forEach((b) => { const k = businessSource(b.leadSource, repFirst); const g = (bs[k] ??= { key: k, rev: 0, n: 0, raw: new Set() }); g.rev += b.amount; g.n++; if (b.leadSource) g.raw.add(b.leadSource); });
  const bizSources = Object.values(bs).sort((a, b) => b.rev - a.rev);
  const crmSources = aggArr(o, (x) => x.source || 'Unspecified', 'count');

  // focus points
  const focus: FocusPoint[] = [];
  if (pace != null) focus.push({ lv: paceLevel, text: `Revenue is at **${pctTxt(pace)} of pace**: ${inr(revT)} invoiced vs ${inr(T.toDate)} target to date. **${inr(balance)}** still needed${f.period === 'q' ? ' this quarter' : ' this year'}.` });
  if (cover != null && balance > 0) focus.push({ lv: cover >= 4 ? 'green' : cover >= 2 ? 'amber' : 'red', text: `Open pipeline covers the balance **${cover.toFixed(1)}×** (KRA norm 4×).${cover < 4 ? ` Gap of ${inr(balance * 4 - pipe)} in pipeline.` : ''}` });
  const named = people.filter((x) => !x.other);
  if (rev && named.length > 1) { const sh = named[0].rev / rev; if (sh >= 0.4) focus.push({ lv: sh >= 0.6 ? 'red' : 'amber', text: `**${named[0].name}** brings **${pctTxt(sh)}** of revenue. High dependence on one person.` }); }
  if (!T.na) { const zero = T.quotaReps.filter((r) => !bills.some((b) => b.rep === r && T.inKRA(b)) && T.forRep(r).toDate > 0); if (zero.length) focus.push({ lv: 'red', text: `No invoiced revenue yet against target: **${zero.join(', ')}**.` }); }
  if (rev) { const pc: Record<string, number> = {}; bills.forEach((b) => (pc[b.cat || 'Other'] = (pc[b.cat || 'Other'] || 0) + b.amount)); const top = Object.entries(pc).sort((a, b) => b[1] - a[1])[0]; if (top && top[1] / rev >= 0.5) focus.push({ lv: 'amber', text: `**${top[0]}** is **${pctTxt(top[1] / rev)}** of revenue. Other product lines are thin.` }); }
  if (rev) focus.push({ lv: rNew / rev >= 0.3 ? 'green' : 'amber', text: `New customers bring **${pctTxt(rNew / rev)}** of revenue (${nNew} of ${nCust} accounts).` });
  const done = intake.filter((x) => x.m < curKey || s.today.getDate() >= 28);
  if (done.length >= 4) {
    const last = done[done.length - 1]; const avg = sum(done.slice(-4, -1), (x) => x.total) / 3;
    if (avg) { const d = (last.total - avg) / avg; focus.push({ lv: d >= 0 ? 'green' : d > -0.25 ? 'amber' : 'red', text: `Funnel intake in **${last.label}**: ${last.total} customers, **${d >= 0 ? '+' : '−'}${pctTxt(Math.abs(d))}** vs prior 3-month average.` }); }
  }
  const rank = { red: 0, amber: 1, green: 2 };
  focus.sort((a, b) => rank[a.lv] - rank[b.lv]);

  return { T, rev, bills, nCust, nNew, nEx, rNew, rEx, revT, ach, pace, paceLevel, balance, cover, pipe, openCount: openOpps.length, cv, notes,
    intake, uniqueCustomers: periodSet.size, firstInPeriod, people: shown, productMix: mix('cat'), regionMix: mix('region'), bizSources, crmSources, focus: focus.slice(0, 5), pctTxt };
}
