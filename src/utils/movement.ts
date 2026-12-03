import { isHold, isLost, isWon } from '@/constants';
import type { Opportunity } from '@/types';
import { monthsRange, sum } from './aggregate';
import { monthKey, monthKeyOf } from './dates';
import type { PipeWindow, ViewState } from './metrics';

export const WINDOW_LABEL: Record<PipeWindow, string> = { '2m': 'last 2 months', '6m': 'last 6 months', '12m': 'last 12 months', all: 'all time' };
const WINDOW_N: Record<PipeWindow, number> = { '2m': 2, '6m': 6, '12m': 12, all: 999 };

/** Months in the filtered set, sliced to the chosen window (optionally clamped to the current month). */
export function windowMonths(s: ViewState, clampToToday = false): string[] {
  let all = monthsRange(s.view.opps);
  if (clampToToday) { const cur = monthKey(s.today); all = all.filter((k) => k <= cur); }
  const n = WINDOW_N[s.pipeWin];
  return n >= all.length ? all : all.slice(-n);
}

/** Funnel added = by CRM funnel date; deleted = closed-lost by close date + on-hold by funnel date. */
export function monthMovement(opps: Opportunity[], m: string) {
  const added = opps.filter((x) => x.funnelDate && monthKeyOf(x.funnelDate) === m);
  const lost = opps.filter((x) => isLost(x) && x.closeDate && monthKeyOf(x.closeDate) === m);
  const hold = opps.filter((x) => isHold(x) && x.funnelDate && monthKeyOf(x.funnelDate) === m);
  const suspects = opps.filter((x) => x.leadDate && monthKeyOf(x.leadDate) === m);
  const won = opps.filter((x) => isWon(x) && x.closeDate && monthKeyOf(x.closeDate) === m);
  const av = sum(added, (x) => x.value); const lv = sum(lost, (x) => x.value); const hv = sum(hold, (x) => x.value);
  return { m, added, lost, hold, suspects, won, av, lv, hv, net: av - lv - hv };
}
