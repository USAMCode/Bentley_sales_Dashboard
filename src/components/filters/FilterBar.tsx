import { SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDashboard } from '@/context/DashboardContext';
import type { FilterKey, Period } from '@/types';
import { uniq } from '@/utils/aggregate';
import { FY } from '@/utils/dates';

/** How many rows each filter value can reach across modules (greys out values with no data). */
function useCoverage() {
  const { data: d } = useDashboard();
  return useMemo(() => {
    const cov = (field: 'rep' | 'region' | 'cat' | 'source' | 'stage' | 'custType') => {
      const m: Record<string, number> = {};
      const bump = (v: string | undefined) => { if (v) m[v] = (m[v] || 0) + 1; };
      d.opps.forEach((o) => bump(o[field === 'rep' ? 'rep' : field] as string));
      if (field === 'rep') { d.leads.forEach((r) => bump(r.rep)); d.activities.forEach((r) => bump(r.rep)); d.billing.forEach((r) => bump(r.rep)); d.callWeeks.forEach((r) => bump(r.rep)); d.connectWeeks.forEach((r) => bump(r.rep)); }
      if (field === 'region') { d.activities.forEach((r) => bump(r.region)); d.billing.forEach((r) => bump(r.region)); d.callWeeks.forEach((r) => bump(r.region)); d.recentCheckins.forEach((r) => bump(r.region)); }
      if (field === 'cat') d.billing.forEach((r) => bump(r.cat));
      return m;
    };
    const uniqOf = <T,>(arr: T[], f: (x: T) => string | undefined) => uniq(arr.map(f).filter(Boolean) as string[]);
    return {
      reps: uniq([...d.reps.map((r) => r.name), ...uniqOf(d.leads, (x) => x.rep), ...uniqOf(d.billing, (x) => x.rep), ...uniqOf(d.callWeeks, (x) => x.rep), ...uniqOf(d.connectWeeks, (x) => x.rep)]),
      cats: uniq([...d.cats, ...uniqOf(d.billing, (x) => x.cat)]).sort(),
      stages: uniq([...d.stages.map((s) => s.key as string), ...uniqOf(d.opps, (x) => x.stage)]),
      count: { rep: cov('rep'), region: cov('region'), cat: cov('cat'), source: cov('source'), stage: cov('stage'), custType: cov('custType') },
    };
  }, [d]);
}

function PeriodSelect({ compact }: { compact?: boolean }) {
  const s = useDashboard();
  const pfy = FY.previousLabel(s.today, s.fyMode);
  const opts: [Period, string][] = compact
    ? [['fy', 'This FY'], ['q', 'This quarter'], ['pfy', `Previous FY (${pfy})`], ['all', 'All time']]
    : [['all', 'All time'], ['fy', 'This FY'], ['q', 'This quarter'], ['pfy', `Previous FY (${pfy})`]];
  return (
    <>
      <label className="flabel" htmlFor="f-period">Period</label>
      <select id="f-period" className="inp" value={s.filters.period} onChange={(e) => s.setPeriod(e.target.value as Period)}>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </>
  );
}

function Chips({ label, items, field, covKey }: { label: string; items: string[]; field: FilterKey; covKey: 'rep' | 'cat' | 'source' }) {
  const s = useDashboard(); const cov = useCoverage().count[covKey]; const sel = s.filters[field];
  return (
    <div role="group" aria-label={`${label} filter`} className="flex flex-wrap items-center gap-1.5">
      <span className="flabel">{label}</span>
      <button type="button" className="chip chip--all" aria-pressed={sel.length === 0} onClick={() => s.clearFilter(field)}>All</button>
      {items.map((it) => {
        const n = cov[it] || 0;
        return <button key={it} type="button" className={`chip ${n ? '' : 'chip--void'}`} aria-pressed={sel.includes(it)} title={n ? `${n} rows in the data` : 'no rows in the data'} onClick={() => s.toggleFilter(field, it)}>{it}{!n && <span className="opacity-55"> 0</span>}</button>;
      })}
    </div>
  );
}

function Select({ label, items, field, covKey, multiHint }: { label: string; items: string[]; field: FilterKey; covKey?: 'region' | 'stage' | 'custType'; multiHint?: boolean }) {
  const s = useDashboard(); const cov = useCoverage().count; const sel = s.filters[field];
  const id = `f-${field}`;
  return (
    <>
      <label className="flabel" htmlFor={id}>{label}</label>
      <select id={id} className="inp" style={multiHint ? { maxWidth: 150 } : undefined} value={sel.length === 1 ? sel[0] : sel.length ? '__multi__' : ''} onChange={(e) => s.setSingle(field, e.target.value)}>
        <option value="">All</option>
        {sel.length > 1 && <option value="__multi__" disabled>Multiple ({sel.length})</option>}
        {items.map((it) => <option key={it} value={it}>{it}{covKey && !cov[covKey][it] ? ' (no data)' : ''}</option>)}
      </select>
    </>
  );
}

export function FilterBar({ compact }: { compact?: boolean }) {
  const s = useDashboard(); const c = useCoverage();
  const [open, setOpen] = useState(false);
  const active = s.filters.reps.length + s.filters.regions.length + s.filters.cats.length + s.filters.sources.length + s.filters.stages.length + s.filters.custTypes.length;
  return (
    <section aria-label="Filters" className="mx-4 mt-3.5 rounded-card border border-rule bg-surface px-3.5 py-2.5 shadow-card sm:mx-[26px]">
      <button type="button" className="btn mb-0 flex w-full items-center justify-between lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="flex items-center gap-2"><SlidersHorizontal size={14} aria-hidden="true" />Filters{active ? ` · ${active} active` : ''}</span><span>{open ? 'Hide' : 'Show'}</span>
      </button>
      <div className={`${open ? 'mt-2.5 flex' : 'hidden'} flex-wrap items-center gap-x-2.5 gap-y-[7px] lg:flex`}>
        {compact ? (
          <>
            <PeriodSelect compact />
            <Select label="Personnel" items={c.reps} field="reps" multiHint />
            <Select label="Region" items={s.data.regions} field="regions" multiHint />
            <Select label="Product line" items={c.cats} field="cats" multiHint />
            <Select label="Lead source" items={s.data.sources} field="sources" multiHint />
          </>
        ) : (
          <>
            <Chips label="Rep" items={c.reps} field="reps" covKey="rep" />
            <span className="mx-[3px] hidden h-5 w-px bg-rule lg:block" />
            <Chips label="Category" items={c.cats} field="cats" covKey="cat" />
            <span className="mx-[3px] hidden h-5 w-px bg-rule lg:block" />
            <Chips label="Source" items={s.data.sources} field="sources" covKey="source" />
            <span className="mx-[3px] hidden h-5 w-px bg-rule lg:block" />
            <Select label="Region" items={s.data.regions} field="regions" covKey="region" />
            <Select label="Stage" items={c.stages} field="stages" covKey="stage" />
            <Select label="Customer" items={s.data.custTypes} field="custTypes" covKey="custType" />
            <PeriodSelect />
          </>
        )}
        <span className="mx-[3px] hidden h-5 w-px bg-rule lg:block" />
        <button type="button" className="btn whitespace-nowrap" onClick={s.resetFilters}>{compact ? 'Reset all' : 'Reset'}</button>
      </div>
    </section>
  );
}
