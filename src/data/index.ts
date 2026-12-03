import type { Activity, BillingRow, Dataset, Goals, Lead, Meta, Opportunity, Reference } from '@/types';
import { deriveEngagement } from '@/utils/engagement';
import activities from './raw/activities.json';
import billing from './raw/billing.json';
import goals from './raw/goals.json';
import leads from './raw/leads.json';
import meta from './raw/meta.json';
import opportunities from './raw/opportunities.json';
import reference from './raw/reference.json';

/**
 * Single, typed entry point for the CRM export (Sales Command Center, snapshot generated 2026-10-01).
 * Raw records live in ./raw/*.json; engagement roll-ups are derived once at load.
 */
const m = meta as unknown as Meta;
const ref = reference as unknown as Reference;
const acts = activities as unknown as Activity[];

export const dataset: Dataset = {
  ...ref,
  meta: m,
  opps: opportunities as unknown as Opportunity[],
  leads: leads as unknown as Lead[],
  activities: acts,
  billing: billing as unknown as BillingRow[],
  goals: goals as unknown as Goals,
  emailWeeks: [],
  ...deriveEngagement(acts, m.today),
};
export const TODAY = new Date(m.today + 'T00:00:00');
