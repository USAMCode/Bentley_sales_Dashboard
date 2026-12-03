import { ALL_STAGES, STAGE_COLOR, isFunnel, isHold, isLost, isWon } from '@/constants';
import type { Opportunity } from '@/types';
import { monthKey, pd } from './dates';

export const sum = <T,>(arr: readonly T[], fn: (x: T) => number | undefined | null): number => {
  let s = 0;
  for (const x of arr) { const v = fn(x); if (v) s += v; }
  return s;
};
export const uniq = <T,>(arr: readonly T[]): T[] => [...new Set(arr)];
export const groupBy = <T, K>(arr: readonly T[], fn: (x: T) => K): Map<K, T[]> => {
  const m = new Map<K, T[]>();
  for (const x of arr) { const k = fn(x); (m.get(k) ?? m.set(k, []).get(k)!).push(x); }
  return m;
};
/** Normalised account key used to join records across CRM modules. */
export const accountKey = (s: string | null | undefined): string =>
  String(s || '').toLowerCase().replace(/private|pvt|limited|ltd|llp|[^a-z0-9]/g, '');

export interface Group {
  key: string; rows: Opportunity[]; count: number; value: number; byStage: Record<string, number>;
  funnelCount: number; funnelValue: number; wonCount: number; wonValue: number; lostCount: number; holdCount: number; weighted: number;
}
export function aggArr(opps: Opportunity[], keyFn: (o: Opportunity) => string, sortBy: 'value' | 'count' | 'funnel' = 'value'): Group[] {
  const m = new Map<string, Group>();
  for (const o of opps) {
    const k = keyFn(o);
    let g = m.get(k);
    if (!g) {
      g = { key: k, rows: [], count: 0, value: 0, byStage: {}, funnelCount: 0, funnelValue: 0, wonCount: 0, wonValue: 0, lostCount: 0, holdCount: 0, weighted: 0 };
      m.set(k, g);
    }
    g.rows.push(o); g.count++; g.value += o.value || 0;
    g.byStage[o.stage] = (g.byStage[o.stage] || 0) + (o.value || 0);
    g.weighted += (o.value || 0) * (o.prob || 0);
    if (isFunnel(o)) { g.funnelCount++; g.funnelValue += o.value || 0; }
    if (isWon(o)) { g.wonCount++; g.wonValue += o.value || 0; }
    if (isLost(o)) g.lostCount++;
    if (isHold(o)) g.holdCount++;
  }
  const a = [...m.values()];
  a.sort((x, y) => (sortBy === 'count' ? y.count - x.count : sortBy === 'funnel' ? y.funnelValue - x.funnelValue : y.value - x.value));
  return a;
}

export interface Conversion {
  leads: number; funnel: number; won: number; closed: number;
  leadToFunnel: number; funnelToWon: number; winRate: number; leadToWon: number;
}
export function conv(opps: Opportunity[]): Conversion {
  const leads = opps.length;
  const funnel = opps.filter(isFunnel).length;
  const won = opps.filter(isWon).length;
  const closed = opps.filter((o) => isWon(o) || isLost(o)).length;
  return {
    leads, funnel, won, closed,
    leadToFunnel: leads ? funnel / leads : 0,
    funnelToWon: funnel ? won / funnel : 0,
    winRate: closed ? won / closed : 0,
    leadToWon: leads ? won / leads : 0,
  };
}

export interface Seg { key: string; value: number; color: string }
export const stageSegs = (byStage: Record<string, number>, stages: readonly string[] = ALL_STAGES): Seg[] =>
  stages.map((s) => ({ key: s, value: byStage[s] || 0, color: STAGE_COLOR[s] }));

/** Every month key from the first to the last lead date. */
export function monthsRange(opps: Opportunity[]): string[] {
  const ds = opps.map((o) => o.leadDate).filter(Boolean).sort();
  if (!ds.length) return [];
  const start = pd(ds[0])!;
  const end = pd(ds[ds.length - 1])!;
  const out: string[] = [];
  const c = new Date(start.getFullYear(), start.getMonth(), 1);
  const stop = new Date(end.getFullYear(), end.getMonth(), 1);
  while (c <= stop) { out.push(monthKey(c)); c.setMonth(c.getMonth() + 1); }
  return out;
}

export const bestWorst = <T,>(rows: T[], val: (r: T) => number): { best?: T; worst?: T } => {
  if (!rows.length) return {};
  const s = rows.slice().sort((a, b) => val(b) - val(a));
  return { best: s[0], worst: s[s.length - 1] };
};

/** Count items by a string key, sorted descending. */
export const countBy = <T,>(arr: readonly T[], fn: (x: T) => string): [string, number][] => {
  const m: Record<string, number> = {};
  arr.forEach((x) => { const k = fn(x); m[k] = (m[k] || 0) + 1; });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};
