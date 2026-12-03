import { Info } from 'lucide-react';
import type { ReactNode } from 'react';

/** Label with an accessible definition tooltip (native title + focusable icon). */
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1" title={text}>
      {children}
      <span tabIndex={0} role="img" aria-label={text} className="inline-flex text-ink-4 hover:text-ink-2"><Info size={11} aria-hidden="true" /></span>
    </span>
  );
}
