import { describe, expect, it } from 'vitest';
import { FCT_LABEL, NIGERIAN_STATES, normalizeState } from '../../lib/nigeriaStates';
import { jurisdictionFor } from '../../lib/tenancyRules';
import { DEFAULT_JURISDICTIONS } from '../../lib/agreementDefaults';
import { rentPeriod } from '../../lib/paymentFrequency';
import { propertyPhotos } from '../../lib/propertyPhotos';

type Rules = Parameters<typeof jurisdictionFor>[1][number] & { key: string };
const rules = DEFAULT_JURISDICTIONS as unknown as Rules[];

describe('the state list (ISS-160)', () => {
  it('has all 36 states and the capital territory, once each', () => {
    expect(NIGERIAN_STATES).toHaveLength(37);
    expect(new Set(NIGERIAN_STATES).size).toBe(37);
    expect(NIGERIAN_STATES).toContain(FCT_LABEL);
  });

  it('gives a property in the capital the capital rules, however it is written', () => {
    for (const state of [FCT_LABEL, 'FCT', 'Abuja', 'FCT - Abuja', 'federal capital territory']) {
      expect(jurisdictionFor({ state }, rules)?.key).toBe('abuja');
    }
    expect(jurisdictionFor({ state: 'Lagos' }, rules)?.key).toBe('lagos');
    expect(jurisdictionFor({ state: 'Kano' }, rules)?.key).toBe('nigeria-general');
    expect(normalizeState(null)).toBe('');
  });
});

describe('rent period wording (ISS-161)', () => {
  it('reads p.a. for a yearly rent and names the other periods', () => {
    expect(`₦1,200,000${rentPeriod('ANNUAL')}`).toBe('₦1,200,000 p.a.');
    expect(rentPeriod(null)).toBe(' p.a.');
    expect(rentPeriod('MONTHLY')).toBe('/month');
    expect(rentPeriod('QUARTERLY')).toBe('/quarter');
    expect(rentPeriod('BI_ANNUAL')).toBe('/6 months');
  });
});

describe('a listing’s photos (ISS-159)', () => {
  it('lists cover, exterior and gallery once each', () => {
    expect(
      propertyPhotos({ imageUrl: 'a', exteriorPhotoUrl: 'b', photoUrls: ['a', 'c', 'b'] }),
    ).toEqual(['a', 'b', 'c']);
    expect(propertyPhotos({})).toEqual([]);
  });
});
