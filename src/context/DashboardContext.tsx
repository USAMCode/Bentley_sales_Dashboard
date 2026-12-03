import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { STORAGE_KEY } from '@/constants';
import { dataset, TODAY } from '@/data';
import type { FilterKey, Filters, FYMode, Period } from '@/types';
import { EMPTY_FILTERS, applyFilters } from '@/utils/filters';
import type { PipeWindow, StaleMin, ViewState } from '@/utils/metrics';

interface Persisted { fyMode: FYMode; conv: number; pipeWin: PipeWindow; staleMin: StaleMin; filters: Filters }
const DEFAULTS: Persisted = { fyMode: 'usam', conv: 0.25, pipeWin: '6m', staleMin: '2', filters: EMPTY_FILTERS };

function restore(): Persisted {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Partial<Persisted>;
    const f = { ...EMPTY_FILTERS, ...(raw.filters || {}) };
    (['reps', 'regions', 'cats', 'sources', 'stages', 'custTypes'] as FilterKey[]).forEach((k) => { if (!Array.isArray(f[k])) f[k] = []; });
    const valid = new Set(dataset.sources);
    f.sources = f.sources.filter((x) => valid.has(x));
    return { ...DEFAULTS, ...raw, filters: f };
  } catch { return DEFAULTS; }
}

interface Ctx extends ViewState {
  setFyMode(m: FYMode): void;
  setConv(c: number): void;
  setPipeWin(w: PipeWindow): void;
  setStaleMin(m: StaleMin): void;
  toggleFilter(key: FilterKey, value: string): void;
  setSingle(key: FilterKey, value: string): void;
  clearFilter(key: FilterKey): void;
  setPeriod(p: Period): void;
  resetFilters(): void;
}
const DashboardContext = createContext<Ctx | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(restore);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } }, [state]);

  const view = useMemo(() => applyFilters(dataset, state.filters, TODAY, state.fyMode), [state.filters, state.fyMode]);
  const patchFilters = useCallback((fn: (f: Filters) => Filters) => setState((s) => ({ ...s, filters: fn(s.filters) })), []);

  const value = useMemo<Ctx>(() => ({
    data: dataset, today: TODAY, fyMode: state.fyMode, conv: state.conv, pipeWin: state.pipeWin, staleMin: state.staleMin, filters: state.filters, view,
    setFyMode: (fyMode) => setState((s) => ({ ...s, fyMode })),
    setConv: (conv) => setState((s) => ({ ...s, conv })),
    setPipeWin: (pipeWin) => setState((s) => ({ ...s, pipeWin })),
    setStaleMin: (staleMin) => setState((s) => ({ ...s, staleMin })),
    toggleFilter: (key, v) => patchFilters((f) => ({ ...f, [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] })),
    setSingle: (key, v) => patchFilters((f) => ({ ...f, [key]: v ? [v] : [] })),
    clearFilter: (key) => patchFilters((f) => ({ ...f, [key]: [] })),
    setPeriod: (period) => patchFilters((f) => ({ ...f, period })),
    resetFilters: () => patchFilters(() => EMPTY_FILTERS),
  }), [state, view, patchFilters]);

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard(): Ctx {
  const c = useContext(DashboardContext);
  if (!c) throw new Error('useDashboard must be used inside <DashboardProvider>');
  return c;
}
