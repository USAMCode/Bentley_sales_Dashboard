export interface FunnelStep { label: string; sub: string; value: number; color: string }

/** Centred, narrowing funnel: each bar is proportional to the count reaching that stage. */
export function FunnelSteps({ steps }: { steps: FunnelStep[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Pipeline funnel">
      {steps.map((s) => (
        <li key={s.label} className="flex items-center gap-3">
          <span className="w-[104px] shrink-0 text-right text-xs text-ink-3">{s.label}</span>
          <div className="flex flex-1 justify-center">
            <div className="flex h-[38px] min-w-[84px] items-center justify-center rounded-chip px-2 text-center text-[11.5px] font-semibold text-white" style={{ width: `${Math.max(14, (s.value / max) * 100)}%`, background: s.color }}>{s.sub}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
