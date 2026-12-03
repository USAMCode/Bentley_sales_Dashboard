import type { ReactNode } from 'react';
import { STAGE_COLOR } from '@/constants';
import type { Level } from '@/types';

export const Dot = ({ color }: { color: string }) => <span className="dot" style={{ background: color }} aria-hidden="true" />;

export function StageBadge({ stage }: { stage: string }) {
  return <span className="badge"><Dot color={STAGE_COLOR[stage] || '#8A99AB'} />{stage}</span>;
}
export function Signal({ level, children, small }: { level: Level; children: ReactNode; small?: boolean }) {
  return <span className={`signal signal--${level} ${small ? 'signal--sm' : ''}`}><span className="dot" aria-hidden="true" />{children}</span>;
}
export function Delta({ value, children }: { value: number; children: ReactNode }) {
  return <span className={`delta delta--${value > 0.02 ? 'pos' : value < -0.02 ? 'neg' : 'flat'}`}>{children}</span>;
}
export const Tag = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span className={`tag ${className}`}>{children}</span>;
export const Muted = ({ children = '—' }: { children?: ReactNode }) => <span className="muted">{children}</span>;
export const Legend = ({ items }: { items: { label: ReactNode; color: string; extra?: ReactNode }[] }) => (
  <ul className="mt-2 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[11.5px] text-ink-3">
    {items.map((i, k) => <li key={k} className="flex items-center gap-1.5"><Dot color={i.color} />{i.label}{i.extra}</li>)}
  </ul>
);
