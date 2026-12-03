export type FYMode = 'usam' | 'bentley';
export type Period = 'all' | 'fy' | 'q' | 'pfy';
export type Level = 'green' | 'amber' | 'red';

export type StageName =
  | 'Lead' | 'Qualification' | 'Needs Analysis' | 'Proposal' | 'Negotiation'
  | 'On Hold' | 'Closed Won' | 'Closed Lost';

/** A CRM opportunity ("funnel" record). */
export interface Opportunity {
  rep: string; region: string; cat: string; source: string; stage: StageName; custType: string;
  value: number; prob: number;
  leadDate: string; closeDate: string; funnelDate: string; createdDate: string;
  account: string; product: string; qty: number; zone: string; state: string;
  funnelName: string; description: string; funnelStatus: string; ageTier: string; crmStage: string;
  potentialId: string; sourcePrev: string;
}

/** A record from the CRM Leads module (unqualified prospects, separate from opportunities). */
export interface Lead {
  account: string; vertical: string; industry: string; status: string; owner: string;
  city: string; state: string; createdTime: string; description: string; rep: string;
  leadDate: string; source: string; lastActivity: string;
}

export type ActivityType = 'Call' | 'Visit' | 'Meeting' | 'Task';
export interface Activity {
  type: ActivityType; status: 'Completed' | 'Open'; subject?: string; rep: string; region: string;
  account: string; due: string; time?: string; notes: string;
  dir?: 'Inbound' | 'Outbound' | 'Missed'; mins?: number; completed?: string;
  internal?: boolean; taskStatus?: string;
}

export interface BillingRow {
  id: string; invoiceDate: string; invoiceNo: string; account: string; product: string;
  rep: string; region: string; cat: string; amount: number; landing: number; margin: number;
  marginPct: number; received: number; pending: number; qty: number;
  newRenewal: 'New' | 'Renewal' | string; billingQtr: string; orderExecution: string;
  backend: number; backendValue: number; term: string; companyType: string; leadSource: string;
  poDate: string; usamPODate: string;
}

export interface Rep { name: string; region: string; exp: string }
export interface StageDef { key: StageName; prob: number; funnel: boolean; terminal: boolean }
export interface Meta { generated: string; today: string; span: [string, string]; sourceNote: string }

export interface RepGoal {
  quarterlyL: number[]; annualL: number; territory: string; quota: boolean;
  closure: number; revenue: number; funnel: number; leads: number; calls: number; checkins: number; emails: number;
}
export interface Goals {
  meta: {
    source: string; fy: string; companyTargetL: number; directTargetL: number; regionTrackedL: number;
    kpis: { k2_renewalRate: number; k2_floor: number; k3_funnelCover: number; k4_connectsPerWeek: number; k4_stretch: number; k6_attendance: number };
  };
  team: Record<string, number>;
  weekly: { calls: number; checkins: number; emails: number };
  reps: Record<string, RepGoal>;
  cats: Record<string, { closure: number; funnel: number }>;
  regions: Record<string, { closure: number; funnel: number }>;
}

export interface Reference {
  reps: Rep[]; regions: string[]; taxonomy: Record<string, string[]>; cats: string[];
  sources: string[]; custTypes: string[]; stages: StageDef[];
}

/** Weekly roll-up per rep derived from the raw activity log. */
export interface WeekRoll { rep: string; region: string; week: string; total: number; unique: number; fresh: number }
export interface Checkin { date: string; rep: string; account: string; region: string; purpose: string; isNew: boolean }

export interface Dataset extends Reference {
  meta: Meta; opps: Opportunity[]; leads: Lead[]; activities: Activity[]; billing: BillingRow[]; goals: Goals;
  callWeeks: WeekRoll[]; checkinWeeks: WeekRoll[]; connectWeeks: WeekRoll[]; emailWeeks: WeekRoll[]; recentCheckins: Checkin[];
}

export interface Filters {
  reps: string[]; regions: string[]; cats: string[]; sources: string[]; stages: string[]; custTypes: string[]; period: Period;
}
export type FilterKey = Exclude<keyof Filters, 'period'>;

export interface DateWindow { start: Date; end: Date }
export interface Quarter { qNum: number; qKey: string; qLabel: string; start: Date; end: Date }
export interface CurrentQuarter extends Quarter { fyLabel: string }

/** The dataset after the global filter bar has been applied. */
export interface FilteredData {
  opps: Opportunity[]; acts: Activity[]; billing: BillingRow[];
  callWeeks: WeekRoll[]; checkinWeeks: WeekRoll[]; connectWeeks: WeekRoll[]; emailWeeks: WeekRoll[]; recentCheckins: Checkin[];
  win: DateWindow | null;
}

export interface Insight { tone: 'good' | 'warn' | 'bad' | 'info'; label: string; body: string }
