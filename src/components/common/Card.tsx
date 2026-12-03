import type { CSSProperties, ReactNode } from 'react';

export function Card({ title, hint, actions, children, className = '', style, tone }: {
  title?: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; style?: CSSProperties; tone?: 'navy' | 'plain';
}) {
  return (
    <div className={`card ${tone === 'navy' ? '!border-none bg-gradient-to-b from-navy to-navy-2 text-white' : ''} ${className}`} style={style}>
      {(title || hint || actions) && (
        <div className="card__head">
          <div className="min-w-0">
            {title && <h3 className={`card__title ${tone === 'navy' ? 'text-white' : ''}`}>{title}</h3>}
            {hint && <div className="card__hint">{hint}</div>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export function Section({ title, description, children, className = '' }: { title?: ReactNode; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`section ${className}`}>
      {title && (
        <div className="section__head">
          <h2 className="section__title">{title}</h2>
          {description && <span className="section__desc">{description}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Responsive grid helper: 1 column on small screens, `cols` from the `lg` breakpoint. */
const COLS: Record<string, string> = {
  2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4', 5: 'sm:grid-cols-2 lg:grid-cols-5',
  '5-7': 'lg:grid-cols-[5fr_7fr]', '7-5': 'lg:grid-cols-[7fr_5fr]',
};
export function Grid({ cols, children, className = '' }: { cols: 2 | 3 | 4 | 5 | '5-7' | '7-5'; children: ReactNode; className?: string }) {
  return <div className={`grid-g grid-cols-1 ${COLS[cols]} ${className}`}>{children}</div>;
}
