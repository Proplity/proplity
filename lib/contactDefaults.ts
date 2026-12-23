import { z } from 'zod';

// What the public Contact page shows, editable by an admin (Admin > Contact details). An empty
// value hides that item on the page. No database code here, so the admin screen and the public
// page can import it; the readers are in lib/contactDetails.ts.

export type ContactOffice = { city: string; address: string; phone: string; email: string };

export type ContactDetailsView = {
  email: string;
  phone: string;
  whatsapp: string;
  offices: ContactOffice[];
  /** Null while the built-in details are in use. */
  updatedAt: Date | null;
};

export const CONTACT_LIMITS = { offices: 10 } as const;

// Shown until an admin saves their own. They were the placeholders the page shipped with.
export const CONTACT_DEFAULTS: Omit<ContactDetailsView, 'updatedAt'> = {
  email: 'hello@proplity.com',
  phone: '+234 130 800 PROPLITY',
  whatsapp: '+234 100 800 7765489',
  offices: [
    {
      city: 'Lagos',
      address: '15 Lekki Phase 1, Lagos State, Nigeria',
      phone: '+234 1 234 5678',
      email: 'lagos@proplity.com',
    },
    {
      city: 'Abuja',
      address: 'Plot 43 Maitama District, Abuja, FCT',
      phone: '+234 9 678 5432',
      email: 'abuja@proplity.com',
    },
    {
      city: 'Port Harcourt',
      address: 'GRA Phase 2, Port Harcourt, Rivers State',
      phone: '+234 8 123 4567',
      email: 'ph@proplity.com',
    },
  ],
};

const phoneText = z
  .string()
  .trim()
  .max(30, 'A phone number can be at most 30 characters')
  .refine((v) => v === '' || /^[+0-9A-Za-z ()\-.]+$/.test(v), 'Use digits, spaces, + and - only')
  .refine((v) => v === '' || digitsOf(v).length >= 7, 'A phone number needs at least 7 digits');
const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .refine(
    (v) => v === '' || z.string().email().safeParse(v).success,
    'Enter a valid email address',
  );

export const officeSchema = z.object({
  city: z.string().trim().min(1, 'Each office needs a city').max(60),
  address: z.string().trim().min(1, 'Each office needs an address').max(200),
  phone: phoneText,
  email: optionalEmail,
});

export const contactDetailsSchema = z.object({
  email: optionalEmail,
  phone: phoneText,
  whatsapp: phoneText,
  offices: z.array(officeSchema).max(CONTACT_LIMITS.offices),
});

const KEYPAD: Record<string, string> = {
  abc: '2',
  def: '3',
  ghi: '4',
  jkl: '5',
  mno: '6',
  pqrs: '7',
  tuv: '8',
  wxyz: '9',
};

/** The digits of a phone number as typed; letters count as the keys of a phone keypad. */
export function digitsOf(value: string): string {
  return value
    .toLowerCase()
    .replace(/[a-z]/g, (ch) => Object.entries(KEYPAD).find(([letters]) => letters.includes(ch))![1])
    .replace(/\D/g, '');
}

/** A `tel:` link for a phone number, or null when it is empty. */
export function telHref(phone: string): string | null {
  const digits = digitsOf(phone);
  if (!digits) return null;
  return `tel:${phone.trim().startsWith('+') ? '+' : ''}${digits}`;
}

/** A WhatsApp chat link for a number, or null when it is empty. */
export function whatsappHref(number: string): string | null {
  const digits = digitsOf(number);
  return digits ? `https://wa.me/${digits}` : null;
}
