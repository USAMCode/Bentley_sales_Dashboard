import { NavLink } from 'react-router-dom';
import { NAV } from '@/constants/navigation';
import { useDashboard } from '@/context/DashboardContext';
import { fmtDay } from '@/utils/dates';
import { overdueActivities } from '@/utils/metrics';

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const s = useDashboard();
  const overdue = overdueActivities(s).length;
  const groups = NAV.reduce<Record<string, typeof NAV>>((acc, t) => { (acc[t.group] ??= []).push(t); return acc; }, {});
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-navy px-3.5 py-5 text-[#D7E1EE]">
      <div className="flex items-center gap-2.5 px-1.5 pb-[18px]">
        <div className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[7px] bg-gradient-to-br from-pos to-brand text-sm font-bold text-white" aria-hidden="true">B</div>
        <div>
          <div className="text-sm font-semibold leading-[1.15] text-white">Sales Command Center</div>
          <div className="mt-0.5 text-[10.5px] uppercase tracking-[.08em] text-[#8FA2BC]">USAM · Bentley Systems</div>
        </div>
      </div>
      <nav aria-label="Primary" className="flex flex-col gap-px">
        {Object.entries(groups).map(([group, items]) => (
          <div key={group} role="group" aria-label={group} className="flex flex-col gap-px">
            <div className="mx-2 mb-[5px] mt-[15px] text-[10px] uppercase tracking-[.11em] text-[#6F87A6]">{group}</div>
            {items.map((t) => (
              <NavLink key={t.id} to={t.path} onClick={onNavigate}
                className={({ isActive }) => `flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] outline-offset-0 hover:bg-white/5 hover:text-white focus-visible:outline-white ${isActive ? 'bg-pos/20 text-white shadow-[inset_2px_0_0_#2E8B57]' : 'text-[#C2D0E2]'}`}>
                {({ isActive }) => (
                  <>
                    <t.icon size={16} className={`shrink-0 ${isActive ? 'opacity-100' : 'opacity-70'}`} aria-hidden="true" />
                    <span>{t.label}</span>
                    {t.id === 'activities' && overdue > 0 && <span className="ml-auto rounded-full bg-neg px-1.5 py-px text-[10px] font-semibold text-white" aria-label={`${overdue} overdue activities`}>{overdue}</span>}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-auto border-t border-white/[.07] px-2 pt-3.5 text-[11px] leading-normal text-[#8FA2BC]">
        <div><b className="text-white">{s.data.opps.length}</b> opportunities · CRM snapshot</div>
        <div className="mt-[3px]">As of {fmtDay(s.today)}</div>
      </div>
    </div>
  );
}
