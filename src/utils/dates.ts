import type { FYMode, Quarter } from '@/types';

const isoWeekMonday = (y: number, w: number): Date => {
  const jan4 = new Date(y, 0, 4);
  const day = (jan4.getDay() + 6) % 7;
  const mon1 = new Date(jan4);
  mon1.setDate(jan4.getDate() - day);
  const d = new Date(mon1);
  d.setDate(mon1.getDate() + (w - 1) * 7);
  return d;
};

/** Parse "YYYY-MM-DD" or "YYYY-Www" to a local Date (null if empty/invalid). */
export function pd(s: string | Date | null | undefined): Date | null {
  if (!s) return null;
  if (s instanceof Date) return s;
  const wm = /^(\d{4})-W(\d{2})$/.exec(s);
  if (wm) return isoWeekMonday(+wm[1], +wm[2]);
  const d = new Date(s + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? null : d;
}
export function iso(d: Date | string | number): string {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export const daysBetween = (a: Date, b: Date): number => Math.round((+b - +a) / 86400000);
export const monthsBetween = (a: Date, b: Date): number => (+b - +a) / 86400000 / 30.44;
export const monthKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/** Month key of an ISO date string, or null. */
export const monthKeyOf = (s: string | null | undefined): string | null => {
  const d = pd(s);
  return d ? monthKey(d) : null;
};
export const monthLabel = (key: string): string => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
};
export const weekStartOf = (d: Date): Date => {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export const isoWeekStart = (wk: string): string | null => {
  const m = /^(\d{4})-W(\d{2})$/.exec(wk || '');
  return m ? iso(isoWeekMonday(+m[1], +m[2])) : null;
};
/** ISO week key ("2026-W19") for a "YYYY-MM-DD" string. */
export function isoWeekKey(ds: string): string {
  const d = new Date(ds + 'T00:00:00Z');
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - day + 3);
  const fy = t.getUTCFullYear();
  const j4 = new Date(Date.UTC(fy, 0, 4));
  const wk = 1 + Math.round(((+t - +j4) / 864e5 - 3 + ((j4.getUTCDay() + 6) % 7)) / 7);
  return `${fy}-W${String(wk).padStart(2, '0')}`;
}
export const fmtDay = (d: Date, year: '2-digit' | 'numeric' = 'numeric') =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year });

/** Fiscal-year engine. USAM = Apr–Mar, Bentley = Jan–Dec. */
export const FY = {
  info(date: Date, mode: FYMode) {
    const y = date.getFullYear();
    const m = date.getMonth();
    if (mode === 'bentley') {
      const q = Math.floor(m / 3) + 1;
      return { mode, fyStartYear: y, label: 'FY' + y, qNum: q, qLabel: `Q${q} ${y}`, qKey: `${y}-Q${q}`, fyKey: 'B' + y };
    }
    const fyStartYear = m >= 3 ? y : y - 1;
    const q = Math.floor(((m - 3 + 12) % 12) / 3) + 1;
    const label = `FY${String(fyStartYear % 100)}-${String((fyStartYear + 1) % 100)}`;
    return { mode, fyStartYear, label, qNum: q, qLabel: `Q${q} ${label}`, qKey: `${fyStartYear}-Q${q}`, fyKey: 'U' + fyStartYear };
  },
  quarters(fyStartYear: number, mode: FYMode): Quarter[] {
    const out: Quarter[] = [];
    for (let q = 1; q <= 4; q++) {
      let startMonth: number;
      let startYear: number;
      if (mode === 'bentley') { startMonth = (q - 1) * 3; startYear = fyStartYear; }
      else { const m = (q - 1) * 3; startMonth = (3 + m) % 12; startYear = 3 + m >= 12 ? fyStartYear + 1 : fyStartYear; }
      const start = new Date(startYear, startMonth, 1);
      const end = new Date(startYear, startMonth + 3, 0);
      out.push({ qNum: q, qKey: FY.info(start, mode).qKey, qLabel: 'Q' + q, start, end });
    }
    return out;
  },
  label: (mode: FYMode) => (mode === 'bentley' ? 'Bentley FY (Jan–Dec)' : 'USAM FY (Apr–Mar)'),
  /** Short label of the previous fiscal year, e.g. "FY25-26" or "FY2025". */
  previousLabel(today: Date, mode: FYMode) {
    const y = FY.info(today, mode).fyStartYear - 1;
    return mode === 'bentley' ? 'FY' + y : `FY${String(y).slice(2)}-${String(y + 1).slice(2)}`;
  },
};

export const inRange = (s: string | null | undefined, a: Date, b: Date): boolean => {
  const d = pd(s);
  return !!d && d >= a && d <= b;
};
