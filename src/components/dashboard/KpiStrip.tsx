import { Grid } from '@/components/common/Card';
import { KpiCard } from '@/components/common/Kpi';
import { useDashboard } from '@/context/DashboardContext';
import { inr, int, pct } from '@/utils/format';
import { kpiStrip } from '@/utils/metrics';

/** The five headline KPIs shown at the top of every pipeline / segment view. */
export function KpiStrip() {
  const k = kpiStrip(useDashboard());
  return (
    <Grid cols={5} className="mt-3.5">
      <KpiCard label="Total leads" value={int(k.totalLeads)} sub={`${int(k.reachedFunnel)} reached funnel · ${pct(k.leadToFunnel, 0)}`} />
      <KpiCard variant="brand" label="Open funnel value" value={inr(k.openFunnelValue)} sub={`${k.openFunnelCount} active opportunities`} />
      <KpiCard label="Weighted forecast" value={inr(k.weighted)} sub="probability-adjusted pipeline" />
      <KpiCard label="Invoiced revenue (K1)" value={inr(k.invoiced)} valueStyle={{ color: '#1E6B3F' }} sub={`${k.orders} orders · ${k.crmWon} CRM won · win rate ${pct(k.winRate, 0)}`} />
      <KpiCard label="Customer connects" value={int(k.connects)} sub="distinct customers reached (visits + calls) · K4 ≥10/wk" />
    </Grid>
  );
}
