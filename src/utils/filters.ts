import type { DateWindow, Dataset, FilteredData, Filters, FYMode, Period } from '@/types';
import { FY, isoWeekStart, pd } from './dates';

export const EMPTY_FILTERS: Filters = { reps: [], regions: [], cats: [], sources: [], stages: [], custTypes: [], period: 'fy' };

export function periodWindow(period: Period, today: Date, mode: FYMode): DateWindow | null {
  if (period === 'all') return null;
  const info = FY.info(today, mode);
  if (period === 'fy' || period === 'pfy') {
    const qs = FY.quarters(info.fyStartYear - (period === 'pfy' ? 1 : 0), mode);
    return { start: qs[0].start, end: qs[3].end };
  }
  const q = FY.quarters(info.fyStartYear, mode).find((x) => x.qNum === info.qNum)!;
  return { start: q.start, end: q.end };
}

const within = (s: string | undefined, w: DateWindow | null) => {
  if (!w) return true;
  const d = pd(s);
  return !!d && d >= w.start && d <= w.end;
};
const pass = (sel: string[], v: string | undefined, allowEmpty = false) =>
  !sel.length || (allowEmpty && !v) || (!!v && sel.includes(v));

/** Apply the global filter bar to every module in the dataset. */
export function applyFilters(d: Dataset, f: Filters, today: Date, mode: FYMode): FilteredData {
  const win = periodWindow(f.period, today, mode);
  const opps = d.opps.filter((o) =>
    pass(f.reps, o.rep) && pass(f.regions, o.region) && pass(f.cats, o.cat) && pass(f.sources, o.source) &&
    pass(f.stages, o.stage) && pass(f.custTypes, o.custType) && within(o.leadDate, win));
  const acts = d.activities.filter((a) => pass(f.reps, a.rep) && pass(f.regions, a.region) && within(a.due || a.completed, win));
  const weekOk = (w: { rep: string; region: string; week: string }) =>
    pass(f.reps, w.rep) && pass(f.regions, w.region) && (!win || within(isoWeekStart(w.week) ?? undefined, win));
  return {
    opps, acts, win,
    callWeeks: d.callWeeks.filter(weekOk),
    checkinWeeks: d.checkinWeeks.filter(weekOk),
    connectWeeks: d.connectWeeks.filter(weekOk),
    emailWeeks: d.emailWeeks.filter(weekOk),
    recentCheckins: d.recentCheckins.filter((k) => pass(f.reps, k.rep) && pass(f.regions, k.region) && within(k.date, win)),
    billing: d.billing.filter((b) => pass(f.reps, b.rep) && pass(f.regions, b.region) && pass(f.cats, b.cat, true) && within(b.invoiceDate || b.poDate, win)),
  };
}

/** Billing rows matching rep / region / category only (no period) — used for quarter KPIs. */
export const billingInScope = (d: Dataset, f: Filters) =>
  d.billing.filter((b) => pass(f.reps, b.rep) && pass(f.regions, b.region) && pass(f.cats, b.cat, true));

/** Opportunities with every filter except the period (monthly trends need the full history). */
export const oppsIgnoringPeriod = (d: Dataset, f: Filters) =>
  d.opps.filter((o) => pass(f.reps, o.rep) && pass(f.regions, o.region) && pass(f.cats, o.cat) && pass(f.sources, o.source) && pass(f.stages, o.stage) && pass(f.custTypes, o.custType));
