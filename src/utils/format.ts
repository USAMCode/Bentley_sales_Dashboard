/** INR formatting in lakhs / crores, matching the original dashboard. */
export function inr(n: number | null | undefined, opts: { symbol?: boolean } = {}): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const a = Math.abs(n);
  const sign = n < 0 && Math.round(a) > 0 ? '−' : '';
  const sym = opts.symbol === false ? '' : '₹';
  let val: number;
  let unit: string;
  if (a >= 1e7) { val = a / 1e7; unit = ' Cr'; }
  else if (a >= 1e5) { val = a / 1e5; unit = ' L'; }
  else if (a >= 1000) { val = a / 1000; unit = 'K'; }
  else return sign + sym + Math.round(a).toLocaleString('en-IN');
  const dec = val >= 100 ? 0 : val >= 10 ? 1 : 2;
  return sign + sym + val.toFixed(dec) + unit;
}
export const inrShort = (n: number) => inr(n, { symbol: false });
export const int = (n: number | null | undefined) =>
  n === null || n === undefined || Number.isNaN(n) ? '—' : Math.round(n).toLocaleString('en-IN');
export const pct = (n: number | null | undefined, d = 0) =>
  n === null || n === undefined || Number.isNaN(n) ? '—' : (n * 100).toFixed(d) + '%';
export const signedInr = (n: number) => (n >= 0 ? '+' : '−') + inr(Math.abs(n));
export const signedPct = (n: number, d = 0) => (n >= 0 ? '+' : '−') + pct(Math.abs(n), d);
/** Share-of-total label: one decimal for small shares. */
export const shareLabel = (p: number) => (p * 100).toFixed(p > 0 && p < 0.1 ? 1 : 0) + '%';
export const truncate = (s: string, n: number) => (s.length > n ? s.slice(0, n - 2) + '…' : s);
