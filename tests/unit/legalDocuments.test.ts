import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db', () => ({ prisma: { legalDocument: { findUnique } } }));

import { getLegalDocument } from '@/lib/legalDocuments';
import { LEGAL_DEFAULTS } from '@/lib/legalDefaults';

describe('getLegalDocument', () => {
  beforeEach(() => {
    findUnique.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('returns the saved text when an admin has saved one', async () => {
    const updatedAt = new Date('2026-12-16T10:00:00Z');
    findUnique.mockResolvedValue({ body: 'Saved terms text', reviewed: true, updatedAt });
    expect(await getLegalDocument('terms')).toMatchObject({
      body: 'Saved terms text',
      reviewed: true,
      updatedAt,
    });
  });

  it('returns the built-in draft when nothing is saved', async () => {
    findUnique.mockResolvedValue(null);
    expect(await getLegalDocument('privacy')).toMatchObject({
      body: LEGAL_DEFAULTS.privacy,
      reviewed: false,
      updatedAt: null,
    });
  });

  it('returns the built-in draft, not an error, when the table cannot be read', async () => {
    findUnique.mockRejectedValue(new Error('The table `public.LegalDocument` does not exist'));
    expect(await getLegalDocument('terms')).toMatchObject({
      body: LEGAL_DEFAULTS.terms,
      reviewed: false,
      updatedAt: null,
    });
    expect(console.error).toHaveBeenCalled();
  });
});
