import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { handleApiError } from '@/lib/api/errors';
import { LEGAL_DEFAULTS, LEGAL_KEYS } from '@/lib/legalDefaults';
import { getLegalDocument } from '@/lib/legalDocuments';

// Both legal pages as they read now, with the built-in draft of each so the editor can go back to it.
export const GET = withAuth(
  async () => {
    try {
      const documents = await Promise.all(LEGAL_KEYS.map((key) => getLegalDocument(key)));
      return NextResponse.json({
        data: documents.map((d) => ({ ...d, defaultBody: LEGAL_DEFAULTS[d.key] })),
      });
    } catch (err) {
      return handleApiError(err);
    }
  },
  { roles: ['ADMIN'] },
);
