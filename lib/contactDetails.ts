import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  CONTACT_DEFAULTS,
  officeSchema,
  type ContactDetailsView,
  type ContactOffice,
} from '@/lib/contactDefaults';

function officesOf(value: unknown): ContactOffice[] {
  const parsed = z.array(officeSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}

/** The saved details, or the built-in ones when nothing has been saved. Never writes. */
export async function getContactDetails(): Promise<ContactDetailsView> {
  const row = await prisma.contactDetails.findUnique({ where: { id: 'global' } });
  if (!row) return { ...CONTACT_DEFAULTS, updatedAt: null };
  return {
    email: row.email,
    phone: row.phone,
    whatsapp: row.whatsapp,
    offices: officesOf(row.offices),
    updatedAt: row.updatedAt,
  };
}

/**
 * For the public Contact page. If the saved details cannot be read (for example a database that
 * has not had the `ContactDetails` migration yet) the page shows the built-in details instead of
 * failing, and the error is logged. The admin routes use `getContactDetails`, which lets the
 * error through so an admin never mistakes the built-in details for saved ones.
 */
export async function getPublicContactDetails(): Promise<ContactDetailsView> {
  try {
    return await getContactDetails();
  } catch (err) {
    console.error('Could not read the contact details; the page shows the built-in ones.', err);
    return { ...CONTACT_DEFAULTS, updatedAt: null };
  }
}
