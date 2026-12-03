import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DEFAULT_PATH } from '@/constants/navigation';
import { AppShell } from '@/layouts/AppShell';

const Overview = lazy(() => import('@/pages/OverviewPage'));
const Command = lazy(() => import('@/pages/CommandCenterPage'));
const Scorecard = lazy(() => import('@/pages/ScorecardPage'));
const Leads = lazy(() => import('@/pages/LeadsPage'));
const Conversion = lazy(() => import('@/pages/ConversionPage'));
const Pipeline = lazy(() => import('@/pages/PipelinePage'));
const Growth = lazy(() => import('@/pages/GrowthPage'));
const Products = lazy(() => import('@/pages/ProductsPage'));
const Regions = lazy(() => import('@/pages/RegionsPage'));
const Sources = lazy(() => import('@/pages/SourcesPage'));
const Activities = lazy(() => import('@/pages/ActivitiesPage'));
const Engagement = lazy(() => import('@/pages/EngagementPage'));
const Goals = lazy(() => import('@/pages/GoalsPage'));
const Billing = lazy(() => import('@/pages/BillingPage'));
const Renewals = lazy(() => import('@/pages/RenewalsPage'));

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to={DEFAULT_PATH} replace />} />
        <Route path="overview" element={<Overview />} />
        <Route path="command" element={<Command />} />
        <Route path="scorecard" element={<Scorecard />} />
        <Route path="leads" element={<Leads />} />
        <Route path="conversion" element={<Conversion />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="growth" element={<Growth />} />
        <Route path="products" element={<Products />} />
        <Route path="regions" element={<Regions />} />
        <Route path="sources" element={<Sources />} />
        <Route path="activities" element={<Activities />} />
        <Route path="engagement" element={<Engagement />} />
        <Route path="goals" element={<Goals />} />
        <Route path="billing" element={<Billing />} />
        <Route path="renewals" element={<Renewals />} />
        <Route path="*" element={<Navigate to={DEFAULT_PATH} replace />} />
      </Route>
    </Routes>
  );
}
