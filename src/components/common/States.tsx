import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Inbox, Loader2 } from 'lucide-react';
import { RichText } from './RichText';
import type { Insight } from '@/types';

export const EmptyState = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-ink-4"><Inbox size={22} aria-hidden="true" /><p className="m-0 text-[13px]">{children}</p></div>
);
export const LoadingState = () => (
  <div className="flex items-center justify-center gap-2 py-24 text-ink-3" role="status"><Loader2 className="animate-spin" size={18} aria-hidden="true" />Loading view…</div>
);

/** Keeps one broken view from taking down the shell (the original showed the same recovery hint). */
export class ViewErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('[view]', error, info.componentStack); }
  componentDidUpdate(prev: { resetKey: string }) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" role="alert">
        <h3 className="card__title">This view could not be rendered for the current filters</h3>
        <p className="hint mt-2">{this.state.error.message} — clear the filters to recover.</p>
      </div>
    );
  }
}

const TONE: Record<Insight['tone'], string> = {
  good: 'border-l-pos text-pos-ink', warn: 'border-l-warn text-warn-ink', bad: 'border-l-neg text-neg-ink', info: 'border-l-info text-[#2C5E8A]',
};
const DOT: Record<Insight['tone'], string> = { good: 'bg-pos', warn: 'bg-warn', bad: 'bg-neg', info: 'bg-info' };
export function InsightStrip({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null;
  return (
    <div className="mt-3.5 grid gap-[11px] [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]" role="list" aria-label="Insights">
      {insights.map((i) => (
        <div key={i.label} role="listitem" className={`rounded-chip border border-l-[3px] border-rule bg-surface px-[13px] py-2.5 shadow-card ${TONE[i.tone].split(' ')[0]}`}>
          <div className={`flex items-center gap-[7px] text-[10.5px] font-bold uppercase tracking-[.06em] ${TONE[i.tone].split(' ')[1]}`}><span className={`h-2 w-2 rounded-full ${DOT[i.tone]}`} />{i.label}</div>
          <div className="mt-[5px] text-[12.5px] leading-[1.4] text-ink-2"><RichText text={i.body} /></div>
        </div>
      ))}
    </div>
  );
}

export function AttentionList({ items, empty }: { items: { main: string; sub: string; right: string; red?: boolean }[]; empty: string }) {
  if (!items.length) return <div className="muted py-3.5">{empty}</div>;
  return (
    <ul className="scrollbox m-0 list-none p-0">
      {items.map((it, i) => (
        <li key={i} className="flex items-center justify-between gap-2.5 border-b border-rule py-[7px]">
          <div className="min-w-0"><div className="truncate text-[12.5px] font-semibold">{it.main}</div><div className="text-[11px] text-ink-4">{it.sub}</div></div>
          <div className={`num whitespace-nowrap text-xs font-semibold ${it.red ? 'text-neg' : ''}`}>{it.right}</div>
        </li>
      ))}
    </ul>
  );
}
