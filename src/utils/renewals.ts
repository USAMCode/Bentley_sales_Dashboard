import { RENEWAL_GRACE_DAYS } from '@/constants';
import type { BillingRow } from '@/types';
import { sum } from './aggregate';
import { daysBetween, FY, iso, pd } from './dates';
import type { ViewState } from './metrics';

export type RenewalStatus = 'Renewed' | 'Overdue' | 'Lost' | 'Upcoming' | 'Next FY';
export const RENEWAL_COLORS: Record<string, string> = { Renewed: '#2E8B57', Overdue: '#E0A33E', Lost: '#B4416A', Upcoming: '#3D8CC9', 'Next FY': '#8A99AB' };

const FAMILIES: [RegExp, string][] = [
  [/staad.*foundation/i, 'STAAD Foundation'], [/staad.*adv/i, 'STAAD.Pro Advanced'], [/staad/i, 'STAAD.Pro'],
  [/structural work ?suit/i, 'Structural WorkSuite'], [/ram/i, 'RAM'], [/microstation/i, 'MicroStation'], [/plaxis/i, 'PLAXIS'],
  [/open ?flows|sewer|water/i, 'OpenFlows'], [/projectwise/i, 'ProjectWise'], [/descartes/i, 'Descartes'], [/open ?building/i, 'OpenBuildings'],
  [/civil work ?suite/i, 'Civil WorkSuite'], [/sacs/i, 'SACS'], [/auto ?pipe/i, 'AutoPIPE'], [/reinstatement/i, 'Reinstatement'],
];
export const productFamily = (p: string) => { for (const [rx, n] of FAMILIES) if (rx.test(p || '')) return n; return (p || 'Other').trim(); };
const normAccount = (s: string) => String(s || '').toLowerCase().replace(/\b(private|pvt|limited|ltd|llp|india|the|co|company)\b/g, '').replace(/[^a-z0-9]/g, '');
const renewable = (b: BillingRow) => !/perpetual/i.test(b.term || '') && !/reinstatement/i.test(b.product || '');
const addYear = (ds: string) => { const d = pd(ds)!; d.setFullYear(d.getFullYear() + 1); return d; };

export interface RenewalRow {
  key: string; account: string; family: string; rep: string; region: string; cat: string; term: string;
  lastInv: string; amount: number; qty: number; due: string; daysPast: number; status: RenewalStatus;
  renAmt: number; renQty: number; renDate: string; renRep: string; tagMismatch: boolean;
}

/**
 * Each last-FY renewable subscription (customer × product family) is checked against this FY's orders.
 * Lost = more than 30 days past the anniversary with no order.
 */
export function buildRenewals(s: ViewState) {
  const f = s.filters;
  const info0 = FY.info(s.today, s.fyMode);
  const fyStart = info0.fyStartYear - (f.period === 'pfy' ? 1 : 0);
  const qs = FY.quarters(fyStart, s.fyMode);
  const cur = { start: qs[0].start, end: qs[3].end };
  const pqs = FY.quarters(fyStart - 1, s.fyMode);
  const prev = { start: pqs[0].start, end: pqs[3].end };
  const ok = (b: BillingRow) => (!f.reps.length || f.reps.includes(b.rep)) && (!f.regions.length || f.regions.includes(b.region)) && (!f.cats.length || !b.cat || f.cats.includes(b.cat));
  const all = s.data.billing.filter((b) => b.invoiceDate && b.account);
  const inR = (b: BillingRow, r: { start: Date; end: Date }) => { const d = pd(b.invoiceDate); return !!d && d >= r.start && d <= r.end; };
  const key = (b: BillingRow) => normAccount(b.account) + '|' + productFamily(b.product);

  const base = new Map<string, { key: string; account: string; family: string; rep: string; region: string; cat: string; term: string; lastInv: string; amount: number; qty: number }>();
  all.filter((b) => inR(b, prev) && renewable(b) && ok(b)).forEach((b) => {
    const k = key(b);
    let g = base.get(k);
    if (!g) { g = { key: k, account: b.account, family: productFamily(b.product), rep: b.rep, region: b.region, cat: b.cat, term: b.term, lastInv: b.invoiceDate, amount: 0, qty: 0 }; base.set(k, g); }
    g.amount += b.amount || 0; g.qty += b.qty || 0;
    if (b.invoiceDate > g.lastInv) g.lastInv = b.invoiceDate;
  });
  const curOrders = new Map<string, BillingRow[]>();
  all.filter((b) => inR(b, cur)).forEach((b) => { const k = key(b); (curOrders.get(k) ?? curOrders.set(k, []).get(k)!).push(b); });
  const today = f.period === 'pfy' ? cur.end : s.today;

  const rows: RenewalRow[] = [...base.values()].map((g) => {
    const due = addYear(g.lastInv);
    const ren = curOrders.get(g.key) ?? [];
    const daysPast = daysBetween(due, today);
    let status: RenewalStatus;
    if (ren.length) status = 'Renewed';
    else if (due > cur.end) status = 'Next FY';
    else if (daysPast > RENEWAL_GRACE_DAYS) status = 'Lost';
    else if (daysPast >= 0) status = 'Overdue';
    else status = 'Upcoming';
    return {
      ...g, due: iso(due), daysPast, status, renAmt: sum(ren, (x) => x.amount), renQty: sum(ren, (x) => x.qty),
      renDate: ren.length ? ren.map((x) => x.invoiceDate).sort()[0] : '', renRep: ren.length ? ren[0].rep : '',
      tagMismatch: ren.length > 0 && ren.every((x) => x.newRenewal !== 'Renewal'),
    };
  });
  const baseKeys = new Set(base.keys());
  const orphan = all.filter((b) => inR(b, cur) && ok(b) && b.newRenewal === 'Renewal' && !baseKeys.has(key(b)));
  return { rows, orphan, cur, prev, fyStart };
}
