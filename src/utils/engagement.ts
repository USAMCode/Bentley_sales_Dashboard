import type { Activity, Checkin, WeekRoll } from '@/types';
import { accountKey } from './aggregate';
import { isoWeekKey } from './dates';

export interface Engagement {
  callWeeks: WeekRoll[]; checkinWeeks: WeekRoll[]; connectWeeks: WeekRoll[]; recentCheckins: Checkin[];
}

const isExternal = (a: Activity) => !!a.account && !a.internal;

function roll(list: Activity[], uniqueKey: (a: Activity) => string): WeekRoll[] {
  const m = new Map<string, { rep: string; region: string; week: string; total: number; set: Set<string> }>();
  for (const a of list) {
    const week = isoWeekKey(a.completed!);
    const k = a.rep + '|' + week;
    let g = m.get(k);
    if (!g) { g = { rep: a.rep, region: a.region, week, total: 0, set: new Set() }; m.set(k, g); }
    g.total++;
    const u = uniqueKey(a);
    if (u) g.set.add(u);
  }
  return [...m.values()].map((g) => ({ rep: g.rep, region: g.region, week: g.week, total: g.total, unique: g.set.size, fresh: 0 }));
}

/**
 * Weekly engagement series (calls, check-ins, distinct customer "connects") derived live from the
 * raw CRM activity log, exactly as the original dashboard did at boot.
 */
export function deriveEngagement(activities: Activity[], today: string): Engagement {
  const done = activities.filter((a) => a.status === 'Completed' && a.completed && a.completed <= today);
  const visits = done.filter((a) => a.type === 'Visit' || a.type === 'Meeting');
  const calls = done.filter((a) => a.type === 'Call');
  const connected = calls.filter((a) => a.dir !== 'Missed');
  const connect = roll([...visits, ...connected].filter(isExternal), (a) => accountKey(a.account));
  return {
    checkinWeeks: roll(visits, (a) => (isExternal(a) ? accountKey(a.account) : '')),
    callWeeks: roll(calls, (a) => (isExternal(a) && a.dir !== 'Missed' ? accountKey(a.account) : '')),
    connectWeeks: connect.map((w) => ({ ...w, total: w.unique })),
    recentCheckins: visits
      .filter((a) => a.type === 'Visit')
      .sort((a, b) => (a.time || a.completed!).localeCompare(b.time || b.completed!))
      .slice(-120)
      .map((a) => ({ date: a.completed!, rep: a.rep, account: a.account || 'Field visit', region: a.region, purpose: a.notes || a.subject || '', isNew: false })),
  };
}
