import type { Duration, Plan, Pricing } from '@/api/types';

export const DURATIONS: Duration[] = ['monthly', 'quarterly', 'halfYearly', 'yearly'];

export const DURATION_LABEL: Record<Duration, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  halfYearly: 'Half-yearly',
  yearly: 'Yearly',
};

export const DURATION_MONTHS: Record<Duration, number> = {
  monthly: 1,
  quarterly: 3,
  halfYearly: 6,
  yearly: 12,
};

export function isDuration(v: unknown): v is Duration {
  return typeof v === 'string' && (DURATIONS as string[]).includes(v);
}

/** Durations with a price, in display order. */
export function offeredDurations(pricing: Pricing): Duration[] {
  return DURATIONS.filter((d) => typeof pricing[d] === 'number' && (pricing[d] as number) > 0);
}

/** Lowest per-month price over the offered durations (rupees before GST), for "From ₹…/month". */
export function fromMonthly(plan: Pick<Plan, 'pricing'>): number | null {
  const per = offeredDurations(plan.pricing).map((d) => (plan.pricing[d] as number) / DURATION_MONTHS[d]);
  return per.length ? Math.round(Math.min(...per)) : null;
}
