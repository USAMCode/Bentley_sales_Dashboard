import { Menu } from 'lucide-react';
import { SegmentedControl } from '@/components/common/Controls';
import { useDashboard } from '@/context/DashboardContext';
import { FY, fmtDay } from '@/utils/dates';
import type { FYMode } from '@/types';

export function TopBar({ title, onMenu }: { title: string; onMenu: () => void }) {
  const s = useDashboard();
  const info = FY.info(s.today, s.fyMode);
  const win = s.view.win;
  const winTxt = win ? ` · showing ${fmtDay(win.start, '2-digit')} – ${fmtDay(win.end, '2-digit')}` : ' · all time';
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 px-4 pt-4 sm:px-[26px] sm:pt-[18px]">
      <div className="flex min-w-0 items-start gap-3">
        <button type="button" className="btn !p-2 lg:hidden" onClick={onMenu} aria-label="Open navigation menu"><Menu size={18} aria-hidden="true" /></button>
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[25px]">{title}</h1>
          <div className="mt-[3px] text-[13px] text-ink-3" aria-live="polite">
            {s.view.opps.length} opportunities in view · {FY.label(s.fyMode)} · current {info.qLabel}{winTxt}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3.5">
        <span className="flabel hidden sm:inline">Fiscal year</span>
        <SegmentedControl<FYMode> label="Fiscal year basis" value={s.fyMode} onChange={s.setFyMode}
          options={[{ value: 'usam', label: 'USAM (Apr–Mar)' }, { value: 'bentley', label: 'Bentley (Jan–Dec)' }]} />
      </div>
    </header>
  );
}
