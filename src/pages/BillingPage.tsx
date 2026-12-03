import { useMemo } from 'react';
import { GroupedBars } from '@/components/charts/GroupedBars';
import { HBars } from '@/components/charts/HBars';
import { Legend, Signal, Tag } from '@/components/common/Badges';
import { ShareCell } from '@/components/common/Bars';
import { Card, Grid, Section } from '@/components/common/Card';
import { KpiCard } from '@/components/common/Kpi';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DataTable, numCol, type Column } from '@/components/tables/DataTable';
import { useDashboard } from '@/context/DashboardContext';
import type { BillingRow } from '@/types';
import { sum, uniq } from '@/utils/aggregate';
import { inr, int, truncate } from '@/utils/format';

interface Agg { k: string; count: number; qty: number; billing: number; landing: number; margin: number; pend: number }
const rollup = (bills: BillingRow[], key: (b: BillingRow) => string): Agg[] => uniq(bills.map(key)).map((k) => {
  const it = bills.filter((b) => key(b) === k);
  return { k, count: it.length, qty: sum(it, (b) => b.qty), billing: sum(it, (b) => b.amount), landing: sum(it, (b) => b.landing), margin: sum(it, (b) => b.margin), pend: sum(it, (b) => b.pending) };
});
const mp = (a: { billing: number; margin: number }) => (a.billing ? `${((a.margin / a.billing) * 100).toFixed(1)}%` : '—');
const marginCls = (n: number) => (n >= 0 ? 'text-pos-ink' : 'text-neg-ink');

export default function BillingPage() {
  const s = useDashboard(); const bills = s.view.billing;
  const m = useMemo(() => {
    const total = sum(bills, (b) => b.amount); const landing = sum(bills, (b) => b.landing); const margin = sum(bills, (b) => b.margin);
    const newO = bills.filter((b) => b.newRenewal === 'New'); const ren = bills.filter((b) => b.newRenewal === 'Renewal');
    const pendExec = bills.filter((b) => b.orderExecution === 'Pending');
    return { total, landing, margin, newO, ren, pendExec, executed: bills.filter((b) => b.orderExecution === 'Executed').length, pending: sum(bills, (b) => b.pending), qty: sum(bills, (b) => b.qty),
      qtr: rollup(bills.filter((b) => b.billingQtr), (b) => b.billingQtr).sort((a, b) => a.k.localeCompare(b.k)),
      reps: rollup(bills, (b) => b.rep).sort((a, b) => b.billing - a.billing), cats: rollup(bills.filter((b) => b.cat), (b) => b.cat).sort((a, b) => b.billing - a.billing),
      prods: rollup(bills, (b) => b.product || 'Other').sort((a, b) => b.billing - a.billing).slice(0, 12),
      register: bills.slice().sort((a, b) => (b.invoiceDate || b.poDate || '').localeCompare(a.invoiceDate || a.poDate || '')) };
  }, [bills]);
  
  const qtrCols: Column<Agg>[] = [
    { key: 'k', header: 'Quarter', render: (r) => <b>{r.k}</b>, footer: 'Total' }, numCol('c', 'Orders', (r) => r.count, undefined, bills.length),
    numCol('b', 'Billing', (r) => inr(r.billing), undefined, inr(m.total)), numCol('l', 'Landing', (r) => inr(r.landing), undefined, inr(m.landing)),
    numCol('m', 'Margin', (r) => <span className="text-pos-ink">{inr(r.margin)}</span>, undefined, inr(m.margin)), numCol('p', 'Margin %', (r) => mp(r), undefined, mp({ billing: m.total, margin: m.margin })),
  ];
  const catCols: Column<Agg>[] = [
    { key: 'k', header: 'Domain', render: (r) => <b>{r.k}</b> }, numCol('c', 'Orders', (r) => r.count), numCol('b', 'Billing', (r) => inr(r.billing)),
    numCol('m', 'Margin', (r) => <span className="text-pos-ink">{inr(r.margin)}</span>), numCol('p', 'Margin %', (r) => mp(r)),
  ];
  const repCols: Column<Agg>[] = [
    { key: 'k', header: 'Rep', sort: (r) => r.k, render: (r) => <b>{r.k}</b>, footer: 'Total' }, numCol('c', 'Orders', (r) => r.count, (r) => r.count, bills.length), numCol('q', 'Qty', (r) => r.qty, (r) => r.qty, m.qty),
    numCol('b', 'Billing', (r) => inr(r.billing), (r) => r.billing, inr(m.total)), numCol('s', '% of total', (r) => <ShareCell value={r.billing} total={m.total} />, (r) => r.billing, '100%'),
    numCol('l', 'Landing', (r) => inr(r.landing), (r) => r.landing, inr(m.landing)), numCol('m', 'Margin', (r) => <span className={marginCls(r.margin)}>{inr(r.margin)}</span>, (r) => r.margin, inr(m.margin)),
    numCol('p', 'Margin %', (r) => mp(r), (r) => (r.billing ? r.margin / r.billing : 0), mp({ billing: m.total, margin: m.margin })), numCol('d', 'Pending', (r) => (r.pend ? <span className="text-neg-ink">{inr(r.pend)}</span> : '—'), (r) => r.pend, m.pending ? inr(m.pending) : '—'),
  ];
  const prodCols: Column<Agg>[] = [
    { key: 'k', header: 'Product', render: (r) => <b>{truncate(r.k, 30)}</b> }, numCol('q', 'Qty', (r) => r.qty), numCol('b', 'Billing', (r) => inr(r.billing)),
    numCol('m', 'Margin', (r) => <span className={marginCls(r.margin)}>{inr(r.margin)}</span>), numCol('p', '%', (r) => mp(r)),
  ];
  const orderCols: Column<BillingRow>[] = [
    { key: 'd', header: 'Invoice date', sort: (b) => b.invoiceDate || b.poDate || '', render: (b) => b.invoiceDate || b.poDate || '', nowrap: true },
    { key: 'q', header: 'Qtr', sort: (b) => b.billingQtr, render: (b) => b.billingQtr, nowrap: true },
    { key: 'a', header: 'Account', sort: (b) => b.account, render: (b) => <><b>{b.account}</b><div className="text-[11px] text-ink-4">{b.companyType}</div></> },
    { key: 'p', header: 'Product', sort: (b) => b.product, render: (b) => b.product }, { key: 'r', header: 'Rep', sort: (b) => b.rep, render: (b) => b.rep }, { key: 'g', header: 'Region', sort: (b) => b.region, render: (b) => b.region },
    numCol('qty', 'Qty', (b) => b.qty || 1, (b) => b.qty), numCol('eu', 'EU Price', (b) => inr(b.amount), (b) => b.amount), numCol('l', 'Landing', (b) => inr(b.landing || 0), (b) => b.landing),
    numCol('m', 'Margin', (b) => <span className={marginCls(b.margin || 0)}>{inr(b.margin || 0)}</span>, (b) => b.margin),
    { key: 't', header: 'Type', sort: (b) => b.newRenewal, render: (b) => (b.newRenewal === 'Renewal' ? <Tag className="!bg-[#EAF3EC] !text-[#2c7048]">Renewal</Tag> : <Tag className="!bg-[#F6EEE3] !text-[#8a6418]">New</Tag>) },
    { key: 's', header: 'Status', sort: (b) => b.orderExecution, render: (b) => <Signal level={b.orderExecution === 'Pending' ? 'amber' : 'green'}>{b.orderExecution === 'Pending' ? 'Pending' : 'Executed'}</Signal> },
  ];

  return (
    <>
      <KpiStrip />
      <Section><Grid cols={5}>
        <KpiCard label="Customer billing (EU Price)" value={inr(m.total)} sub={`${bills.length} orders · ${int(m.qty)} units`} />
        <KpiCard variant="brand" label="Landing price (DTP)" value={inr(m.landing)} sub="after backend discount" />
        <KpiCard label="Margin" value={inr(m.margin)} valueStyle={{ color: '#1E6B3F' }} sub={`${m.total ? ((m.margin / m.total) * 100).toFixed(1) : '0.0'}% avg margin`} />
        <KpiCard label="Executed / Pending" value={<>{m.executed}<span className="muted text-base"> / {m.pendExec.length}</span></>} sub={`${inr(sum(m.pendExec, (b) => b.amount))} pending execution`} />
        <KpiCard label="New vs Renewal" value={<>{m.newO.length}<span className="muted text-base"> / {m.ren.length}</span></>} sub={`New ${inr(sum(m.newO, (b) => b.amount))} · Renew ${inr(sum(m.ren, (b) => b.amount))}`} />
      </Grid></Section>
      <Section><Grid cols={2}>
        <Card title="Revenue by quarter" hint="customer billing vs landing price">
          <GroupedBars ariaLabel="Billing versus landing price by quarter" data={m.qtr.map((q) => ({ label: q.k, billing: q.billing, landing: q.landing }))} series={[{ key: 'billing', name: 'Billing (EU)', color: '#3D8CC9' }, { key: 'landing', name: 'Landing (DTP)', color: '#0E5D44' }]} valueFmt={(n) => inr(n, { symbol: false })} />
          <div className="mt-3"><DataTable caption="Revenue by quarter" columns={qtrCols} rows={m.qtr} rowKey={(r) => r.k} /></div>
        </Card>
        <Card title="Revenue by domain" hint="billing vs landing">
          <HBars ariaLabel="Billing split into margin and landing cost by domain" labelWidth={130} valueFmt={(n) => inr(n)} rows={m.cats.map((c) => ({ label: c.k, value: c.billing, segments: [{ key: 'margin', value: c.margin, color: '#2E8B57' }, { key: 'landing', value: c.landing, color: '#3D8CC9' }] }))} />
          <Legend items={[{ label: 'Margin', color: '#2E8B57' }, { label: 'Landing cost', color: '#3D8CC9' }]} />
          <div className="mt-3"><DataTable caption="Revenue by domain" columns={catCols} rows={m.cats} rowKey={(r) => r.k} /></div>
        </Card>
      </Grid></Section>
      <Section><Grid cols={2}>
        <Card title="Salesperson performance" hint="billing, landing & margin"><DataTable caption="Salesperson performance" columns={repCols} rows={m.reps} rowKey={(r) => r.k} /></Card>
        <Card title="Product performance" hint="top products by billing value">
          <HBars ariaLabel="Top products by billing" labelWidth={170} rowHeight={26} color="#3D8CC9" valueFmt={(n) => inr(n)} rows={m.prods.map((p) => ({ label: truncate(p.k, 22), value: p.billing }))} />
          <div className="mt-3"><DataTable caption="Product performance" columns={prodCols} rows={m.prods} rowKey={(r) => r.k} /></div>
        </Card>
      </Grid></Section>
      <Card className="section" title="Order register" hint={`all ${bills.length} orders from the order-loading workbook`}>
        <DataTable caption="Order register" columns={orderCols} rows={m.register} rowKey={(b) => b.id} maxHeight={520} pageSize={100} />
      </Card>
    </>
  );
}
