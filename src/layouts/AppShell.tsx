import { X } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { InsightStrip, LoadingState, ViewErrorBoundary } from '@/components/common/States';
import { FilterBar } from '@/components/filters/FilterBar';
import { TopBar } from '@/components/layout/TopBar';
import { Sidebar } from '@/components/navigation/Sidebar';
import { NAV } from '@/constants/navigation';
import { useDashboard } from '@/context/DashboardContext';
import { insightsFor } from '@/utils/insights';

export function AppShell() {
  const { pathname } = useLocation();
  const tab = NAV.find((t) => t.path === pathname) ?? NAV[1];
  const s = useDashboard();
  const [menu, setMenu] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setMenu(false); window.scrollTo({ top: 0 }); document.title = `${tab.label} — Sales Command Center · Bentley · USAM`; }, [pathname, tab.label]);
  useEffect(() => {
    if (!menu) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menu]);

  const insights = tab.id === 'master' ? [] : insightsFor(tab.id, s);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[236px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Skip to content</a>
      <aside className="sticky top-0 hidden h-screen lg:block"><Sidebar /></aside>
      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMenu(false)} />
          <div className="absolute inset-y-0 left-0 w-[260px] max-w-[85vw] shadow-pop">
            <button ref={closeRef} type="button" className="absolute right-2 top-2 z-10 rounded p-1.5 text-white hover:bg-white/10" onClick={() => setMenu(false)} aria-label="Close navigation menu"><X size={18} aria-hidden="true" /></button>
            <Sidebar onNavigate={() => setMenu(false)} />
          </div>
        </div>
      )}
      <main id="main" className="flex min-w-0 flex-col">
        <TopBar title={tab.label} onMenu={() => setMenu(true)} />
        <FilterBar compact={tab.id === 'master'} />
        <div className="px-4 pb-10 pt-[18px] sm:px-[26px]">
          <InsightStrip insights={insights} />
          <ViewErrorBoundary resetKey={pathname + JSON.stringify(s.filters)}>
            <Suspense fallback={<LoadingState />}><Outlet /></Suspense>
          </ViewErrorBoundary>
        </div>
      </main>
    </div>
  );
}
