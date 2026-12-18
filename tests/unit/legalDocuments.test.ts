import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db', () => ({ prisma: { legalDocument: { findUnique } } }));

import { getLegalDocument, getPublicLegalDocument } from '@/lib/legalDocuments';
import { LEGAL_DEFAULTS } from '@/lib/legalDefaults';

const failRead = () => Promise.reject(new Error('The table `public.LegalDocument` does not exist'));

describe('getLegalDocument', () => {
  beforeEach(() => {
    findUnique.mockReset();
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

  it('lets a read error through, so the admin editor never shows the draft as saved text', async () => {
    findUnique.mockImplementation(failRead);
    await expect(getLegalDocument('terms')).rejects.toThrow('does not exist');
  });
});

describe('getPublicLegalDocument', () => {
  beforeEach(() => {
    findUnique.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('returns the text like getLegalDocument when it can be read', async () => {
    findUnique.mockResolvedValue(null);
    expect(await getPublicLegalDocument('terms')).toMatchObject({ body: LEGAL_DEFAULTS.terms });
  });

  it('returns null, not the draft and not an error, when the text cannot be read', async () => {
    findUnique.mockImplementation(failRead);
    expect(await getPublicLegalDocument('terms')).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});
