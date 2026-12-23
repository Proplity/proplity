import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db', () => ({ prisma: { contactDetails: { findUnique } } }));

import {
  CONTACT_DEFAULTS,
  contactDetailsSchema,
  digitsOf,
  telHref,
  whatsappHref,
} from '@/lib/contactDefaults';
import { getContactDetails, getPublicContactDetails } from '@/lib/contactDetails';

beforeEach(() => {
  findUnique.mockReset();
});

describe('phone links', () => {
  it('keeps a leading plus and drops spaces and dashes', () => {
    expect(telHref('+234 801-234 5678')).toBe('tel:+2348012345678');
    expect(telHref('0801 234 5678')).toBe('tel:08012345678');
  });

  it('reads letters as the keys of a phone keypad', () => {
    expect(digitsOf('0800 CALL')).toBe('08002255');
  });

  it('gives no link for an empty number', () => {
    expect(telHref('')).toBeNull();
    expect(telHref('  ')).toBeNull();
    expect(whatsappHref('')).toBeNull();
  });

  it('builds a WhatsApp link from the digits only', () => {
    expect(whatsappHref('+234 802 345 6789')).toBe('https://wa.me/2348023456789');
  });
});

describe('the details an admin can save', () => {
  const ok = { email: 'a@b.co', phone: '+234 801 234 5678', whatsapp: '', offices: [] };

  it('accepts empty values, which hide an item', () => {
    expect(contactDetailsSchema.safeParse({ ...ok, email: '', phone: '' }).success).toBe(true);
  });

  it('lower-cases and trims an email', () => {
    const parsed = contactDetailsSchema.parse({ ...ok, email: '  Hello@Acme.CO ' });
    expect(parsed.email).toBe('hello@acme.co');
  });

  it('refuses a bad email, a short number and an office without a city', () => {
    expect(contactDetailsSchema.safeParse({ ...ok, email: 'nope' }).success).toBe(false);
    expect(contactDetailsSchema.safeParse({ ...ok, phone: '123' }).success).toBe(false);
    expect(
      contactDetailsSchema.safeParse({
        ...ok,
        offices: [{ city: ' ', address: 'x', phone: '', email: '' }],
      }).success,
    ).toBe(false);
  });
});

describe('reading the details', () => {
  it('gives the built-in details when nothing is saved', async () => {
    findUnique.mockResolvedValue(null);
    expect(await getContactDetails()).toEqual({ ...CONTACT_DEFAULTS, updatedAt: null });
  });

  it('lets a read error through for the admin, so the built-in details are never mistaken for saved ones', async () => {
    findUnique.mockRejectedValue(new Error('relation "ContactDetails" does not exist'));
    await expect(getContactDetails()).rejects.toThrow('does not exist');
  });

  it('falls back to the built-in details for the public page, and logs the error', async () => {
    findUnique.mockRejectedValue(new Error('relation "ContactDetails" does not exist'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await getPublicContactDetails()).toEqual({ ...CONTACT_DEFAULTS, updatedAt: null });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
