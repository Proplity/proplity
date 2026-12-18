import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { withAuth } from '@/lib/api/withAuth';
import { validateBody } from '@/lib/api/validate';
import { handleApiError } from '@/lib/api/errors';
import { LEGAL_BODY_LIMITS, isLegalKey } from '@/lib/legalDefaults';
import { getLegalDocument } from '@/lib/legalDocuments';

const { min, max } = LEGAL_BODY_LIMITS;
const schema = z.object({
  body: z
    .string()
    .trim()
    .min(min, `The text must be at least ${min} characters`)
    .max(max, `The text can be at most ${max.toLocaleString('en-NG')} characters`),
  reviewed: z.boolean(),
});

export const PUT = withAuth(
  async (req, { session }, { params }: { params: Promise<{ key: string }> }) => {
    try {
      const { key } = await params;
      if (!isLegalKey(key)) {
        return NextResponse.json({ error: 'No such document' }, { status: 404 });
      }
      const validated = await validateBody(req, schema);
      if (!validated.success) return validated.response;
      const { body, reviewed } = validated.data;

      // The audit entry keeps the wording that was replaced, so an earlier version can be recovered.
      const previous = await getLegalDocument(key);
      await prisma.$transaction([
        prisma.legalDocument.upsert({
          where: { key },
          create: { key, body, reviewed, updatedById: session.sub },
          update: { body, reviewed, updatedById: session.sub },
        }),
        prisma.auditLog.create({
          data: {
            actorId: session.sub,
            action: 'LEGAL_DOCUMENT_UPDATED',
            entityType: 'LegalDocument',
            entityId: key,
            metadata: {
              reviewed,
              previousReviewed: previous.reviewed,
              previousBody: previous.body,
            } as object,
          },
        }),
      ]);
      return NextResponse.json({ data: await getLegalDocument(key) });
    } catch (err) {
      return handleApiError(err);
    }
  },
  { roles: ['ADMIN'] },
);
