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
