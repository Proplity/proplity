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

/** The saved text of a legal page, or the built-in draft when nothing has been saved. Never writes. */
export async function getLegalDocument(key: LegalKey): Promise<LegalDocumentView> {
  const row = await prisma.legalDocument.findUnique({ where: { key } });
  return {
    key,
    title: LEGAL_TITLES[key],
    body: row?.body ?? LEGAL_DEFAULTS[key],
    reviewed: row?.reviewed ?? false,
    updatedAt: row?.updatedAt ?? null,
  };
}

/**
 * For the public Terms and Privacy pages. Returns null when the saved text cannot be read (for
 * example a database that has not had the `LegalDocument` migration yet), so the page can say
 * "coming soon" instead of failing, and logs the error. The admin routes use `getLegalDocument`,
 * which lets the error through so an admin never mistakes the draft for saved text.
 */
export async function getPublicLegalDocument(key: LegalKey): Promise<LegalDocumentView | null> {
  try {
    return await getLegalDocument(key);
  } catch (err) {
    console.error(`Could not read the ${key} text; the page shows "coming soon".`, err);
    return null;
  }
}
