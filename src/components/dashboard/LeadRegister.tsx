import { useMemo, useState } from 'react';
import { Card } from '@/components/common/Card';
import { Dot, Muted } from '@/components/common/Badges';
import { SearchInput, SelectInput } from '@/components/common/Controls';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { CAT_COLOR } from '@/constants';
import { useDashboard } from '@/context/DashboardContext';
import { downloadCsv } from '@/utils/csv';
import { inRange } from '@/utils/dates';
import { inr } from '@/utils/format';

const SW_RX: [RegExp, string, string][] = [
  [/staad/i, 'STAAD.Pro', 'Structural'], [/microstation/i, 'MicroStation', 'Platform / CAD'], [/plaxis/i, 'PLAXIS', 'Geotechnical'],
  [/open ?flows|watergems|sewergems|hammer/i, 'OpenFlows', 'Water'], [/open ?roads|civil/i, 'OpenRoads / Civil', 'Civil'],
  [/open ?building|obd/i, 'OpenBuildings Designer', 'Buildings'], [/projectwise/i, 'ProjectWise', 'Project Management'], [/\bram\b/i, 'RAM', 'Structural'],
  [/structural work ?suite/i, 'Structural WorkSuite', 'Structural'], [/sacs/i, 'SACS', 'Structural'], [/autopipe/i, 'AutoPIPE', 'Other'],
  [/pls|tower/i, 'PLS-CADD / Tower', 'Other'], [/descartes|context ?capture|itwin/i, 'Reality / iTwin', 'Civil'],
];
const inferSoftware = (t: string) => { for (const [rx, sw, cat] of SW_RX) if (rx.test(t || '')) return { sw, cat }; return null; };
const inferQty = (t: string) => { const m = String(t || '').match(/(\d+)\s*(?:nos?|licen[cs]es?|users?|qty|seats?|keys?)\b/i) || String(t || '').match(/qty\s*[:-]?\s*(\d+)/i); return m ? +m[1] : null; };

interface Row { type: 'Opportunity' | 'CRM lead'; date: string; account: string; rep: string; region: string; cat: string; dom: string; sw: string; qty: number | ''; value: number; stage: string; source: string; notes: string }

/**
 * Unified register of opportunities and (when no opportunity-only filter is active) raw CRM leads.
 * CRM leads have no product / category fields, so software and quantity are read from their description.
 */
export function LeadRegister({ title = 'Lead register' }: { title?: string }) {
  const s = useDashboard();
  const f = s.filters; const win = s.view.win;
  const includeLeads = !f.cats.length && !f.stages.length && !f.custTypes.length && !f.sources.length && !f.regions.length;
  const [q, setQ] = useState(''); const [type, setType] = useState('');

  const rows = useMemo<Row[]>(() => {
    const r: Row[] = s.view.opps.map((x) => ({ type: 'Opportunity', date: x.createdDate || x.leadDate || x.funnelDate || '', account: x.account || '—', rep: x.rep, region: x.region || '', cat: x.cat, dom: '', sw: x.product || '', qty: x.qty || '', value: x.value || 0, stage: x.stage, source: x.source || '', notes: x.funnelName || '' }));
    if (includeLeads) s.data.leads.forEach((l) => {
      if (f.reps.length && !f.reps.includes(l.rep)) return;
      if (win && !inRange(l.leadDate, win.start, win.end)) return;
      const inf = inferSoftware(`${l.description || ''} ${l.industry || ''}`);
      r.push({ type: 'CRM lead', date: l.leadDate || '', account: l.account || '—', rep: l.rep, region: l.city || l.state || '', cat: inf?.cat ?? '', dom: [l.vertical, l.industry].filter(Boolean).join(' · '), sw: inf?.sw ?? '', qty: inferQty(l.description) || '', value: 0, stage: l.status || '', source: l.source || '', notes: l.description || '' });
    });
    return r.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [s.view.opps, s.data.leads, includeLeads, f.reps, win]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => (!type || r.type === type) && (!t || [r.account, r.rep, r.region, r.cat, r.dom, r.sw, r.stage, r.source, r.notes].join(' ').toLowerCase().includes(t)));
  }, [rows, q, type]);
  const nOpp = rows.filter((r) => r.type === 'Opportunity').length;
  const active = [f.reps, f.cats, f.sources, f.regions, f.stages].filter((x) => x.length).map((x) => x.join(', '));

  const cols: Column<Row>[] = [
    { key: 'date', header: 'Date added', render: (r) => r.date || '—', sort: (r) => r.date, nowrap: true },
    { key: 'account', header: 'Company', sort: (r) => r.account, render: (r) => <><b>{r.account}</b>{r.type === 'CRM lead' && r.notes && <div className="muted max-w-[280px] text-[11px]">{r.notes.slice(0, 90)}</div>}</> },
    { key: 'rep', header: 'Rep', sort: (r) => r.rep, render: (r) => r.rep || '—' },
    { key: 'region', header: 'Region', sort: (r) => r.region, render: (r) => r.region || '—' },
    { key: 'cat', header: 'Domain', sort: (r) => r.cat, render: (r) => <>{r.cat && <><Dot color={CAT_COLOR[r.cat] || '#888'} /> {r.cat}</>}{r.dom && <div className="muted text-[11px]">{r.dom}</div>}{!r.cat && !r.dom && <Muted />}</> },
    { key: 'sw', header: 'Software', sort: (r) => r.sw, render: (r) => r.sw || <Muted /> },
    numCol('qty', 'Qty', (r) => r.qty || <Muted />, (r) => Number(r.qty) || 0),
    numCol('value', 'Value', (r) => (r.value ? inr(r.value) : <Muted />), (r) => r.value),
    { key: 'stage', header: 'Stage / status', sort: (r) => r.stage, render: (r) => r.stage },
    { key: 'source', header: 'Source', sort: (r) => r.source, render: (r) => r.source || '—' },
    { key: 'type', header: 'Type', sort: (r) => r.type, render: (r) => <span className="muted">{r.type}</span> },
  ];

  return (
    <Card className="section" title={title}
      hint={<>{active.length ? `filtered: ${active.join(' · ')}` : 'all reps, categories & sources'} · <b>{filtered.length}</b> rows ({nOpp} opportunities{includeLeads ? ` · ${rows.length - nOpp} CRM leads` : ''})</>}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput label="Search the register" value={q} onChange={setQ} placeholder="Search company, software…" />
          <SelectInput label="Record type" value={type} onChange={setType} options={[{ value: '', label: 'All rows' }, { value: 'Opportunity', label: 'Opportunity' }, ...(includeLeads ? [{ value: 'CRM lead', label: 'CRM lead' }] : [])]} />
          <button type="button" className="btn" onClick={() => downloadCsv('lead-register.csv', ['Date added', 'Company', 'Rep', 'Region', 'Domain', 'Industry', 'Software', 'Qty', 'Value', 'Stage / status', 'Source', 'Type', 'Notes'], filtered.map((r) => [r.date, r.account, r.rep, r.region, r.cat, r.dom, r.sw, r.qty, r.value || '', r.stage, r.source, r.type, r.notes]))}>Download CSV</button>
        </div>
      }>
      {!includeLeads && <div className="hint mb-2">CRM leads are hidden while a category, source, region, stage or customer filter is on — the Leads module has no such fields.</div>}
      <DataTable caption={title} columns={cols} rows={filtered} rowKey={(_, i) => i} pageSize={100} maxHeight={560} empty="No leads match the current filters." />
      <div className="hint mt-2">Opportunities carry domain, software & qty from the funnel. For CRM leads, software, domain & qty are read from the lead description where mentioned — the module has no product field.</div>
    </Card>
  );
}
