# Sales Command Center — Bentley · USAM

A React + TypeScript rebuild of the offline "Sales Command Center" HTML export. Same 15 views, terminology,
KRA scorecard logic, INR formatting and USAM/Bentley fiscal-year switch — without the offline bundler runtime.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
npm run lint
npm test         # smoke-renders all 15 routes against the real dataset
```

## Structure
```
src/
  data/            typed entry point (index.ts) + raw/*.json extracted from the export
  types/           Opportunity, Lead, Activity, BillingRow, Goals, Filters …
  utils/           pure logic: format, dates (fiscal-year engine), aggregate, filters,
                   engagement, metrics (KPIs, forecast, KRA scorecard), insights, renewals, overview, movement
  context/         DashboardContext (filters, FY mode, forecast slider; persisted to localStorage)
  components/      common · charts (Recharts + SVG gauge) · tables (DataTable) · filters · navigation · layout · dashboard
  pages/           one file per view (lazy-loaded routes)
  layouts/         AppShell (sidebar, mobile drawer, top bar, filter bar, insight strip)
```

## Views
Overview: Management Overview, Command Center, Employee Scorecard · Pipeline: Leads, Conversion, Pipeline & Aging,
Funnel Growth · Segments: Products, Regions, Sources & Customers · Engagement: Activities, Check-ins & Calls ·
Planning: Goals & Forecast, Billing & Closure, Renewals.

## Data notes
* Snapshot generated 2026-10-01 ("today" = 2026-09-30): 250 opportunities, 878 CRM leads, 8,546 activities,
  136 order-loading rows, FY26-27 KRA goals. To refresh, replace the files in `src/data/raw/`.
* The CRM export has no key linking opportunities to activities. The original compared `undefined === undefined`, so
  "Funnel without open activity" and "Last actioned" were not meaningful. Here they match on normalised **account name**
  (63 of 103 open-funnel deals link to at least one activity).
* The data contains customer names and phone numbers in activity notes. Treat the repo as confidential.
