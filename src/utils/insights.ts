import { BENCH_F2W, BENCH_L2F, isFunnel, isHold, isLost, isOpenFunnel } from '@/constants';
import type { Insight } from '@/types';
import { aggArr, bestWorst, conv, monthsRange, sum, uniq } from './aggregate';
import { monthKeyOf } from './dates';
import { inr, pct } from './format';
import { computeScores, overdueActivities, plan, quarterActuals, type ViewState } from './metrics';
import { accountKey } from './aggregate';

/** Bodies use **bold** markers; the UI renders them safely without innerHTML. */
const b = (s: string | number) => `**${s}**`;

/** Open-funnel deals with no open scheduled activity for the same customer (matched by account name). */
export function funnelWithoutNextStep(s: ViewState) {
  const open = new Set(s.data.activities.filter((a) => a.status === 'Open').map((a) => accountKey(a.account)));
  return s.view.opps.filter((o) => isOpenFunnel(o) && !open.has(accountKey(o.account)));
}

function build(tab: string, s: ViewState): Insight[] {
  const o = s.view.opps;
  const out: Insight[] = [];
  const list = (a: string[]) => a.join(', ');

  switch (tab) {
    case 'command': {
      const sc = computeScores(s);
      if (sc.summary.red) out.push({ tone: 'bad', label: 'Reps at risk', body: `${b(sc.summary.red)} of ${sc.cards.length} reps are below 70% of goal — see the Scorecard for who needs support.` });
      const pl = plan(s);
      if (pl.balance > 0) out.push({ tone: pl.funnelPending > 0 ? 'warn' : 'good', label: 'Closure gap', body: `${b(inr(pl.balance))} still to close this quarter. ${pl.funnelPending > 0 ? `Need ${b(inr(pl.funnelPending))} more open funnel at ${Math.round(pl.conv * 100)}% conversion.` : 'Open funnel is sufficient to cover it.'}` });
      const od = overdueActivities(s).length;
      if (od) out.push({ tone: 'bad', label: 'Overdue activities', body: `${b(od)} open activities are past their due date and need action.` });
      const c = conv(o);
      out.push({ tone: c.leadToFunnel >= BENCH_L2F ? 'good' : 'warn', label: 'Lead → funnel', body: `Running at ${b(pct(c.leadToFunnel, 0))} vs ${pct(BENCH_L2F, 0)} benchmark.` });
      break;
    }
    case 'leads': {
      const byRep = aggArr(o, (x) => x.rep, 'count');
      if (!byRep.length) break;
      const bw = bestWorst(byRep, (g) => g.count);
      out.push({ tone: 'info', label: 'Most leads', body: `${b(bw.best!.key)} generated ${bw.best!.count} leads; ${b(bw.worst!.key)} the fewest (${bw.worst!.count}).` });
      const cats = s.data.cats.map((c) => ({ c, n: o.filter((x) => x.cat === c).length })).sort((x, y) => y.n - x.n);
      if (cats[0]?.n) out.push({ tone: 'info', label: 'Lead mix', body: `${b(cats[0].c)} leads dominate (${pct(cats[0].n / (o.length || 1), 0)} of all leads).` });
      const months = monthsRange(o);
      if (months.length >= 2) {
        const last = o.filter((x) => monthKeyOf(x.leadDate) === months[months.length - 1]).length;
        const prev = o.filter((x) => monthKeyOf(x.leadDate) === months[months.length - 2]).length;
        const d = prev ? (last - prev) / prev : 0;
        out.push({ tone: d >= 0 ? 'good' : 'warn', label: 'Lead momentum', body: `Latest month ${d >= 0 ? 'up' : 'down'} ${b(pct(Math.abs(d), 0))} vs prior (${last} vs ${prev}).` });
      }
      break;
    }
    case 'conversion': {
      const dims: [string, (x: (typeof o)[number]) => string][] = [['salesperson', (x) => x.rep], ['region', (x) => x.region], ['product category', (x) => x.cat]];
      for (const [name, fn] of dims) {
        const rows = aggArr(o, fn, 'count').filter((g) => g.count >= 4).map((g) => ({ k: g.key, r: conv(g.rows).leadToFunnel }));
        if (rows.length) {
          const bw = bestWorst(rows, (x) => x.r);
          out.push({ tone: bw.best!.r >= BENCH_L2F ? 'good' : 'warn', label: `Best ${name} L→F`, body: `${b(bw.best!.k)} converts at ${pct(bw.best!.r, 0)}; ${b(bw.worst!.k)} lags at ${pct(bw.worst!.r, 0)}.` });
        }
      }
      const f2w = conv(o).funnelToWon;
      out.push({ tone: f2w >= BENCH_F2W ? 'good' : 'warn', label: 'Funnel → business', body: `Closing ${b(pct(f2w, 0))} of funnel vs ${pct(BENCH_F2W, 0)} target.` });
      break;
    }
    case 'pipeline': {
      const stale = o.filter(isFunnel).filter((x) => { const d = x.funnelDate || x.leadDate; return d && (+s.today - +new Date(d + 'T00:00:00')) / 86400000 / 30.44 >= 4; });
      out.push({ tone: stale.length ? 'warn' : 'good', label: 'Funnel ageing', body: stale.length ? `${b(inr(sum(stale, (x) => x.value)))} (${stale.length} deals) stuck 4+ months — risk of going cold.` : 'No funnel older than 4 months — healthy velocity.' });
      const added = sum(o.filter((x) => x.funnelDate), (x) => x.value);
      const deleted = sum(o.filter((x) => isLost(x) || isHold(x)), (x) => x.value);
      out.push({ tone: added >= deleted * 2 ? 'good' : added >= deleted ? 'warn' : 'bad', label: 'Add vs delete', body: `Added ${b(inr(added))} vs lost/hold ${b(inr(deleted))} — retention ${deleted ? (added / deleted).toFixed(1) + '×' : '∞'}.` });
      break;
    }
    case 'products': {
      const cat = aggArr(o, (x) => x.cat, 'value');
      if (!cat.length) break;
      const bw = bestWorst(cat.map((g) => ({ k: g.key, r: conv(g.rows).leadToFunnel })), (x) => x.r);
      out.push({ tone: 'info', label: 'Top category', body: `${b(cat[0].key)} holds ${pct(cat[0].value / (sum(o, (x) => x.value) || 1), 0)} of total value.` });
      out.push({ tone: bw.best!.r >= BENCH_L2F ? 'good' : 'warn', label: 'Best converting category', body: `${b(bw.best!.k)} converts ${pct(bw.best!.r, 0)} lead→funnel; ${b(bw.worst!.k)} only ${pct(bw.worst!.r, 0)}.` });
      const prod = aggArr(o.filter(isFunnel), (x) => x.product, 'value')[0];
      if (prod) out.push({ tone: 'info', label: 'Strongest funnel product', body: `${b(prod.key)} leads funnel value at ${inr(prod.value)}.` });
      break;
    }
    case 'regions': {
      const reg = aggArr(o, (x) => x.region, 'value');
      if (!reg.length) break;
      const tot = sum(o, (x) => x.value) || 1;
      out.push({ tone: 'info', label: 'Top region', body: `${b(reg[0].key)} holds ${b(pct(reg[0].value / tot, 0))} of total funnel value.` });
      const cv = reg.filter((g) => g.count >= 4).map((g) => ({ k: g.key, r: conv(g.rows).leadToFunnel }));
      if (cv.length) {
        const bw = bestWorst(cv, (x) => x.r);
        out.push({ tone: bw.worst!.r < BENCH_L2F ? 'warn' : 'good', label: 'Conversion spread', body: `${b(bw.best!.k)} best at ${pct(bw.best!.r, 0)}, ${b(bw.worst!.k)} weakest at ${pct(bw.worst!.r, 0)}.` });
      }
      const off = reg.filter((g) => { const goal = s.data.goals.regions[g.key]; return goal && g.funnelValue < goal.funnel * 0.6; });
      if (off.length) out.push({ tone: 'warn', label: 'Regions below funnel goal', body: `${list(off.slice(0, 3).map((g) => g.key))} are under 60% of funnel target.` });
      break;
    }
    case 'segments': {
      if (!o.length) break;
      const src = aggArr(o, (x) => x.source, 'count').map((g) => ({ k: g.key, r: conv(g.rows).leadToFunnel }));
      const bw = bestWorst(src, (x) => x.r);
      out.push({ tone: 'good', label: 'Best source', body: `${b(bw.best!.k)} converts best (${pct(bw.best!.r, 0)} lead→funnel).` });
      out.push({ tone: 'warn', label: 'Weakest source', body: `${b(bw.worst!.k)} lags at ${pct(bw.worst!.r, 0)} — review lead quality.` });
      const cust = aggArr(o, (x) => x.custType, 'value')[0];
      if (cust) out.push({ tone: 'info', label: 'Top customer type', body: `${b(cust.key)} drives the most value (${inr(cust.value)}).` });
      break;
    }
    case 'activities': {
      const open = s.view.acts.filter((a) => a.status === 'Open');
      const overdue = overdueActivities(s);
      out.push({ tone: overdue.length ? 'bad' : 'good', label: 'Overdue', body: overdue.length ? `${b(overdue.length)} open activities past due (${pct(open.length ? overdue.length / open.length : 0, 0)} of open).` : 'No overdue activities — team is current.' });
      const noNext = funnelWithoutNextStep(s);
      out.push({ tone: noNext.length ? 'warn' : 'good', label: 'Coverage', body: noNext.length ? `${b(noNext.length)} open funnels have no scheduled next step.` : 'Every open funnel has a next activity.' });
      break;
    }
    case 'engagement': {
      const sc = quarterActuals(s);
      const wk = s.data.goals.weekly;
      const ciOff = sc.filter((r) => r.checkinsPace < (r.goal?.checkins || wk.checkins) * 0.7).map((r) => r.rep);
      const callOff = sc.filter((r) => r.callsPace < (r.goal?.calls || wk.calls) * 0.7).map((r) => r.rep);
      out.push({ tone: ciOff.length ? 'bad' : 'good', label: 'Check-in pace', body: ciOff.length ? `${list(ciOff.slice(0, 4))} below 70% of check-in goal.` : 'All reps meeting check-in cadence.' });
      out.push({ tone: callOff.length ? 'warn' : 'good', label: 'Call pace', body: callOff.length ? `${list(callOff.slice(0, 4))} below 70% of call goal.` : 'All reps meeting call cadence.' });
      break;
    }
    case 'goals': {
      const pl = plan(s);
      out.push({ tone: pl.balance > 0 ? 'warn' : 'good', label: 'Closure balance', body: pl.balance > 0 ? `${b(inr(pl.balance))} left to hit quarter goal — back-working needs ${b(pl.leadsPending)} more leads.` : 'Quarter closure goal already met.' });
      out.push({ tone: 'info', label: 'Activity plan', body: `To cover the gap: ~${b(pl.callsReq)} calls, ${b(pl.emailsReq)} emails, ${b(pl.checkinsReq)} check-ins still needed this quarter.` });
      break;
    }
    case 'billing': {
      const bills = s.view.billing;
      const total = sum(bills, (x) => x.amount);
      const margin = sum(bills, (x) => x.margin || 0);
      const mp = total ? (margin / total) * 100 : 0;
      const pend = bills.filter((x) => x.orderExecution === 'Pending');
      out.push({ tone: 'info', label: 'Order book', body: `${b(bills.length)} orders totalling ${b(inr(total))} customer billing across ${uniq(bills.map((x) => x.billingQtr).filter(Boolean)).length} quarters.` });
      out.push({ tone: mp >= 10 ? 'good' : mp >= 5 ? 'warn' : 'bad', label: 'Margin health', body: `Average margin ${b(mp.toFixed(1) + '%')} (${inr(margin)} total). ${mp < 10 ? 'Consider reviewing backend discounts.' : 'Healthy margin profile.'}` });
      if (pend.length) out.push({ tone: 'warn', label: 'Pending execution', body: `${b(pend.length)} orders (${inr(sum(pend, (x) => x.amount))}) still awaiting execution.` });
      const ren = bills.filter((x) => x.newRenewal === 'Renewal');
      if (ren.length) out.push({ tone: 'info', label: 'Renewal base', body: `${b(ren.length)} renewals worth ${b(inr(sum(ren, (x) => x.amount)))} — ${pct(sum(ren, (x) => x.amount) / total, 0)} of total.` });
      break;
    }
  }
  return out;
}

/** Insight generators must never break a page (empty filter results used to throw in the original). */
export function insightsFor(tab: string, s: ViewState): Insight[] {
  try { return build(tab, s); } catch (err) { console.warn('[insights] skipped:', err); return []; }
}
