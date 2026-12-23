import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth } from '@/lib/api/withAuth';
import { validateBody } from '@/lib/api/validate';
import { handleApiError } from '@/lib/api/errors';
import { CONTACT_DEFAULTS, contactDetailsSchema } from '@/lib/contactDefaults';
import { getContactDetails } from '@/lib/contactDetails';

// The details on the public Contact page as they read now, with the built-in ones so the editor
// can go back to them.
export const GET = withAuth(
  async () => {
    try {
      return NextResponse.json({
        data: { ...(await getContactDetails()), defaults: CONTACT_DEFAULTS },
      });
    } catch (err) {
      return handleApiError(err);
    }
  },
  { roles: ['ADMIN'] },
);

export const PUT = withAuth(
  async (req, { session }) => {
    try {
      const validated = await validateBody(req, contactDetailsSchema);
      if (!validated.success) return validated.response;
      const { email, phone, whatsapp, offices } = validated.data;

      // The audit entry keeps what was replaced, so an earlier version can be recovered.
      const previous = await getContactDetails();
      await prisma.$transaction([
        prisma.contactDetails.upsert({
          where: { id: 'global' },
          create: { id: 'global', email, phone, whatsapp, offices, updatedById: session.sub },
          update: { email, phone, whatsapp, offices, updatedById: session.sub },
        }),
        prisma.auditLog.create({
          data: {
            actorId: session.sub,
            action: 'CONTACT_DETAILS_UPDATED',
            entityType: 'ContactDetails',
            entityId: 'global',
            metadata: {
              previous: {
                email: previous.email,
                phone: previous.phone,
                whatsapp: previous.whatsapp,
                offices: previous.offices,
              },
            } as object,
          },
        }),
      ]);
      return NextResponse.json({
        data: { ...(await getContactDetails()), defaults: CONTACT_DEFAULTS },
      });
    } catch (err) {
      return handleApiError(err);
    }
  },
  { roles: ['ADMIN'] },
);
