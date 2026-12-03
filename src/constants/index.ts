import type { Level, Opportunity, StageName } from '@/types';

export const STAGE_COLOR: Record<string, string> = {
  Lead: '#9DB2C9', Qualification: '#6E8CB3', 'Needs Analysis': '#E0A33E', Proposal: '#3D8CC9',
  Negotiation: '#6E5BA6', 'Closed Won': '#2E8B57', 'Closed Lost': '#B4416A', 'On Hold': '#B08968',
};
export const CAT_COLOR: Record<string, string> = {
  Structural: '#0E5D44', Civil: '#3D8CC9', Water: '#1FA2B8', Geotechnical: '#B08968',
  'Project Management': '#6E5BA6', 'Platform / CAD': '#E0A33E', Buildings: '#B4416A', Other: '#8A99AB',
};
export const SOURCE_COLOR: Record<string, string> = {
  'Bentley sourced': '#0E5D44', 'USAM customer': '#3D8CC9', 'Sales generated': '#E0A33E', Referral: '#6E5BA6',
  'Marketing / Web': '#1FA2B8', 'Cold call': '#8A99AB', 'Bentley (OEM)': '#0E5D44', 'Existing Customer': '#3D8CC9',
  'Cold Call': '#8A99AB', 'Employee Referral': '#6E5BA6', 'External Referral': '#B08968', IndiaMART: '#E0A33E',
  'Trade Show': '#1FA2B8', 'Public Relations': '#B4416A', 'Salesperson generated': '#C28236', 'New Customer': '#E0A33E',
  Marketing: '#1FA2B8', LC: '#4A6FA5', BD: '#6E8CB3', Other: '#9DB2C9',
};
export const PALETTE = ['#0E5D44', '#3D8CC9', '#E0A33E', '#6E5BA6', '#1FA2B8', '#B4416A', '#B08968', '#6E8CB3', '#2E8B57', '#C28236', '#4A6FA5', '#9DB2C9'];
export const colorAt = (i: number) => PALETTE[i % PALETTE.length];
export const LEVEL_COLOR: Record<Level, string> = { green: '#2E8B57', amber: '#E0A33E', red: '#C9445F' };

export const STAGE_FLOW: StageName[] = ['Lead', 'Qualification', 'Needs Analysis', 'Proposal', 'Negotiation', 'Closed Won'];
export const ALL_STAGES: StageName[] = ['Lead', 'Qualification', 'Needs Analysis', 'Proposal', 'Negotiation', 'On Hold', 'Closed Won', 'Closed Lost'];
export const OPEN_FUNNEL: StageName[] = ['Needs Analysis', 'Proposal', 'Negotiation'];
export const FUNNEL_ALL: StageName[] = ['Needs Analysis', 'Proposal', 'Negotiation', 'On Hold'];
export const FUNNEL_STAGES_WITH_HOLD: StageName[] = ['Needs Analysis', 'Proposal', 'Negotiation', 'On Hold'];

/** Benchmarks and KRA constants (FY26-27 KRA scorecard). */
export const BENCH_L2F = 0.4;
export const BENCH_F2W = 0.25;
export const K4_GOAL = 10;
export const K4_STRETCH = 15;
export const FUNNEL_COVER_X = 4;
export const RENEWAL_GRACE_DAYS = 30;
export const STORAGE_KEY = 'bscc.v1';

export const isFunnel = (o: Opportunity) => FUNNEL_ALL.includes(o.stage);
export const isOpenFunnel = (o: Opportunity) => OPEN_FUNNEL.includes(o.stage);
export const isWon = (o: Opportunity) => o.stage === 'Closed Won';
export const isLost = (o: Opportunity) => o.stage === 'Closed Lost';
export const isHold = (o: Opportunity) => o.stage === 'On Hold';
/** Open, not yet won or lost (used for the weighted forecast). */
export const isLive = (o: Opportunity) => !isWon(o) && !isLost(o);

/** Red / amber / green by actual ÷ target. */
export function traffic(ratio: number): { level: Level; color: string; label: string } {
  if (ratio >= 0.95) return { level: 'green', color: LEVEL_COLOR.green, label: 'On track' };
  if (ratio >= 0.7) return { level: 'amber', color: LEVEL_COLOR.amber, label: 'At risk' };
  return { level: 'red', color: LEVEL_COLOR.red, label: 'Off track' };
}
