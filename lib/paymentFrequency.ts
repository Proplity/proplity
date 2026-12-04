// How a payment frequency reads on screen. The stored values are ANNUAL, BI_ANNUAL, QUARTERLY and
// MONTHLY. A yearly amount reads "p.a."; the others read "/month" and so on. Agreement text spells
// "per annum" out, separately.
const SUFFIX: Record<string, string> = {
  ANNUAL: ' p.a.',
  BI_ANNUAL: '/6 months',
  QUARTERLY: '/quarter',
  MONTHLY: '/month',
};

const NAME: Record<string, string> = {
  ANNUAL: 'Yearly',
  BI_ANNUAL: 'Every 6 months',
  QUARTERLY: 'Quarterly',
  MONTHLY: 'Monthly',
};

/** What follows an amount: " p.a.", "/6 months", "/quarter" or "/month". Defaults to yearly. */
export function rentPeriod(freq?: string | null): string {
  return SUFFIX[(freq ?? 'ANNUAL').toUpperCase()] ?? SUFFIX.ANNUAL;
}

/** The adjective: Yearly, Every 6 months, Quarterly or Monthly. */
export function frequencyName(freq?: string | null): string {
  return NAME[(freq ?? 'ANNUAL').toUpperCase()] ?? 'Yearly';
}
