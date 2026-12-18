import { prisma } from '@/lib/db';
import { LEGAL_DEFAULTS, LEGAL_TITLES, type LegalKey } from '@/lib/legalDefaults';

export type LegalDocumentView = {
  key: LegalKey;
  title: string;
  body: string;
  reviewed: boolean;
  /** Null while the built-in draft is in use. */
  updatedAt: Date | null;
};

/**
 * The saved text of a legal page, or the built-in draft when nothing has been saved. Never writes.
 *
 * If the table cannot be read (for example a database that has not had the `LegalDocument`
 * migration yet), the public page shows the built-in draft instead of an error page, and the
 * failure is logged. A visitor must always be able to read the Terms and Privacy Policy.
 */
export async function getLegalDocument(key: LegalKey): Promise<LegalDocumentView> {
  let row: { body: string; reviewed: boolean; updatedAt: Date } | null = null;
  try {
    row = await prisma.legalDocument.findUnique({ where: { key } });
  } catch (err) {
    console.error(`Could not read the saved ${key} text; showing the built-in draft.`, err);
  }
  return {
    key,
    title: LEGAL_TITLES[key],
    body: row?.body ?? LEGAL_DEFAULTS[key],
    reviewed: row?.reviewed ?? false,
    updatedAt: row?.updatedAt ?? null,
  };
}
