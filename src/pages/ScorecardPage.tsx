import { useMemo } from 'react';
import { Signal } from '@/components/common/Badges';
import { Card, Section } from '@/components/common/Card';
import { Tip } from '@/components/common/Tip';
import { useDashboard } from '@/context/DashboardContext';
import type { Level } from '@/types';
import { pct } from '@/utils/format';
import { computeScores, SCORE_METRICS, type RepScore } from '@/utils/metrics';

const LABEL: Record<Level, string> = { green: 'On track', amber: 'Needs support', red: 'At risk' };
const BG: Record<Level, string> = { green: 'rgba(46,139,87,.14)', amber: 'rgba(224,163,62,.16)', red: 'rgba(201,68,95,.14)' };
const HEAD: Record<Level, string> = { green: 'bg-pos-tint', amber: 'bg-warn-tint', red: 'bg-neg-tint' };
const FILL: Record<Level, string> = { green: 'bg-pos', amber: 'bg-warn', red: 'bg-neg' };

function RepCard({ c }: { c: RepScore }) {
  return (
    <article className="overflow-hidden rounded-card border border-rule bg-surface shadow-card" aria-label={`${c.rep} scorecard`}>
      <div className={`flex items-center justify-between gap-2.5 border-b border-rule px-[15px] py-[13px] ${HEAD[c.level]}`}>
        <div><div className="text-[15px] font-semibold">{c.rep}</div><div className="mt-px text-[11px] text-ink-3">{c.region} · {c.exp}</div></div>
        <div className="flex items-center gap-[7px] rounded-full border border-rule bg-white px-[11px] py-1 text-xs font-bold"><span className={`h-2.5 w-2.5 rounded-full ${FILL[c.level]}`} />{pct(c.score, 0)}</div>
      </div>
      <div className="px-[15px] pb-[13px] pt-1.5">
        {SCORE_METRICS.map((m) => {
          const mt = c.metrics[m.key];
          return (
            <div key={m.key} className="grid grid-cols-[96px_1fr_70px_14px] items-center gap-[9px] border-b border-surface-3 py-[7px] text-xs last:border-b-0">
              <span className="text-[11.5px] text-ink-3"><Tip text={m.desc}>{m.label}{m.code && <span className="ml-1 rounded-[3px] bg-surface-3 px-[3px] py-px align-middle text-[9px] font-bold text-ink-4">{m.code}</span>}</Tip></span>
              <span className="relative h-[7px] rounded-full bg-surface-3" role="progressbar" aria-label={`${m.label} attainment`} aria-valuenow={Math.round(mt.ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
                <i className={`block h-full rounded-full ${FILL[mt.level]}`} style={{ width: `${Math.min(100, mt.ratio * 100)}%` }} />
              </span>
              <span className="num text-right text-[11.5px] font-semibold">{m.format(mt.actual)}{mt.target ? <span className="muted">/{m.format(mt.target)}</span> : null}</span>
              <span className={`h-2.5 w-2.5 justify-self-center rounded-full ${FILL[mt.level]}`} aria-label={mt.level} />
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-[5px] border-t border-rule bg-surface-2 px-[15px] pb-3 pt-[9px]">
        {c.info.map((i) => <div key={i.key} className="flex items-center justify-between gap-2 text-[11px] text-ink-3"><Tip text={i.desc}>{i.label}</Tip><span className="num font-semibold text-ink-2">{i.txt}</span></div>)}
      </div>
    </article>
  );
}

export default function ScorecardPage() {
  const s = useDashboard();
  const { cards, summary, q } = useMemo(() => computeScores(s), [s]);
  const pill = (n: number, label: string, hint: string, color: string) => (
    <div className="flex items-center gap-2 rounded-card border border-rule bg-surface px-4 py-2.5 font-semibold"><span className="num text-2xl" style={{ color }}>{n}</span><div><div style={{ color }}>{label}</div><div className="hint font-normal">{hint}</div></div></div>
  );
  return (
    <>
      <Section><div className="flex flex-wrap gap-2.5">
        {pill(summary.green, 'On track', 'meeting goals', '#1E6B3F')}{pill(summary.amber, 'Needs support', '70–95% of goal', '#8A6418')}{pill(summary.red, 'At risk', 'below 70%', '#A6293F')}
        <div className="ml-auto rounded-card border border-rule bg-surface px-4 py-2.5"><div className="hint">Scoring window</div><div className="font-semibold">{q.qLabel}</div></div>
      </div></Section>
      <Section title="Employee scorecards" description="weighted RYG across funnel, closure, conversion & activity discipline · vs goal sheet">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3.5">{cards.map((c) => <RepCard key={c.rep} c={c} />)}</div>
      </Section>
      <Card className="section" title="Scorecard matrix" hint="% attainment vs target per metric · cells coloured red / yellow / green">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scorecard matrix">
          <table className="tbl tbl--sm"><caption className="sr-only">Attainment against target per metric for each quota-holding rep</caption>
            <thead><tr><th scope="col">Salesperson</th>{SCORE_METRICS.map((m) => <th key={m.key} scope="col" className="r"><Tip text={m.desc}>{m.label}{m.code ? ` ${m.code}` : ''}</Tip></th>)}<th scope="col" className="r">Overall</th><th scope="col">Status</th></tr></thead>
            <tbody>{cards.map((c) => (
              <tr key={c.rep}><td><b>{c.rep}</b><div className="text-[11px] text-ink-4">{c.region}</div></td>
                {SCORE_METRICS.map((m) => <td key={m.key} className="r num" style={{ background: BG[c.metrics[m.key].level] }}>{pct(c.metrics[m.key].ratio, 0)}</td>)}
                <td className="r num" style={{ background: BG[c.level] }}><b>{pct(c.score, 0)}</b></td><td><Signal level={c.level}>{LABEL[c.level]}</Signal></td></tr>))}</tbody>
          </table>
        </div>
        <div className="hint mt-2">Weights — Revenue closed 65% · Funnel cover 10% · Connects 10% · Lead→funnel 8% · Calls 7%. Revenue closed counts invoiced orders from the order-loading workbook. Renewals (K2), CRM hygiene (K5) and attendance (K6) are not measurable from the current CRM exports. Quota reps only (per FY26-27 KRA sheet).</div>
      </Card>
    </>
  );
}
