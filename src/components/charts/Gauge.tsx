import { traffic } from '@/constants';
import { pct } from '@/utils/format';

/** Semi-circular attainment gauge (0 → cap, default 120%). Colour follows the traffic-light thresholds. */
export function Gauge({ ratio, size = 160, color, label, labelColor = '#5B6B7E', textColor = '#0B1B2B', cap = 1.2 }: {
  ratio: number; size?: number; color?: string; label?: string; labelColor?: string; textColor?: string; cap?: number;
}) {
  const r = size / 2 - 10; const cx = size / 2; const cy = size * 0.58; const sw = 13;
  const v = Math.max(0, Math.min(cap, ratio));
  const a0 = Math.PI; const a1 = Math.PI + Math.min(1, v / cap) * Math.PI;
  const arc = (end: number) => {
    const x0 = cx + r * Math.cos(a0); const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(end); const y1 = cy + r * Math.sin(end);
    return `M${x0},${y0} A${r},${r} 0 ${end - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`;
  };
  const stroke = color ?? traffic(v).color;
  return (
    <svg viewBox={`0 0 ${size} ${size * 0.6}`} width="100%" style={{ maxWidth: size, height: size * 0.6 }} role="img" aria-label={`${pct(ratio, 0)} ${label ?? ''}`.trim()}>
      <path d={arc(Math.PI * 2 - 0.0001)} fill="none" stroke="#EEF1F5" strokeWidth={sw} strokeLinecap="round" />
      {v > 0 && <path d={arc(a1)} fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />}
      <text x={cx} y={cy - 6} textAnchor="middle" fill={textColor} fontSize={22} fontWeight={700}>{pct(ratio, 0)}</text>
      {label && <text x={cx} y={cy + 12} textAnchor="middle" fill={labelColor} fontSize={10.5}>{label}</text>}
    </svg>
  );
}
