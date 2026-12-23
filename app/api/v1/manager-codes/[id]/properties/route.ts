import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { withAuth } from '@/lib/api/withAuth';
import { handleApiError } from '@/lib/api/errors';
import { validateBody } from '@/lib/api/validate';
import { moveStaffInPropertyThreads } from '@/lib/conversationAccess';
import { notifyUser } from '@/lib/notifications';

type RouteCtx = { params: Promise<{ id: string }> };

// A landlord chooses which of their own properties a linked manager looks after (ISS-168).
// The link is the manager-invite code the manager redeemed; the code only records the
// relationship, so this is the step that actually hands properties over. Ticking a property sets
// its manager, un-ticking takes the manager off again. A property that another manager already
// looks after is left alone: the landlord takes it back first.

async function loadLink(id: string, landlordId: string) {
  const code = await prisma.managerInviteCode.findUnique({
    where: { id },
    include: { linkedManager: { select: { id: true, name: true } } },
  });
  if (!code || code.landlordId !== landlordId) return null;
  return code;
}

export const GET = withAuth(
  async (_req, { session }, ctx: RouteCtx) => {
    try {
      const { id } = await ctx.params;
      const code = await loadLink(id, session.sub);
      if (!code) return NextResponse.json({ error: 'Code not found' }, { status: 404 });
      if (!code.linkedManager) {
        return NextResponse.json(
          { error: 'No manager has used this code yet', code: 'NOT_LINKED' },
          { status: 409 },
        );
      }
      const properties = await prisma.property.findMany({
        where: { landlordId: session.sub, mergedIntoId: null },
        select: {
          id: true,
          name: true,
          city: true,
          state: true,
          managerId: true,
          manager: { select: { id: true, name: true } },
        },
        orderBy: { name: 'asc' },
      });
      return NextResponse.json({
        data: {
          manager: code.linkedManager,
          active: code.status === 'ACTIVE',
          properties: properties.map((p) => ({
            id: p.id,
            name: p.name,
            city: p.city,
            state: p.state,
            shared: p.managerId === code.linkedManager!.id,
            // Set when somebody else looks after it; the landlord cannot tick it here.
            managedBy: p.managerId && p.managerId !== code.linkedManager!.id ? p.manager : null,
          })),
        },
      });
    } catch (err) {
      return handleApiError(err);
    }
  },
  { roles: ['LANDLORD'] },
);

const putSchema = z.object({ propertyIds: z.array(z.string().min(1)).max(1000) });

export const PUT = withAuth(
  async (req, { session }, ctx: RouteCtx) => {
    try {
      const { id } = await ctx.params;
      const code = await loadLink(id, session.sub);
      if (!code) return NextResponse.json({ error: 'Code not found' }, { status: 404 });
      const manager = code.linkedManager;
      if (!manager) {
        return NextResponse.json(
          { error: 'No manager has used this code yet', code: 'NOT_LINKED' },
          { status: 409 },
        );
      }

      const validated = await validateBody(req, putSchema);
      if (!validated.success) return validated.response;
      const wanted = new Set(validated.data.propertyIds);

      const mine = await prisma.property.findMany({
        where: { landlordId: session.sub, mergedIntoId: null },
        select: { id: true, name: true, managerId: true },
      });
      const byId = new Map(mine.map((p) => [p.id, p]));
      if ([...wanted].some((pid) => !byId.has(pid))) {
        return NextResponse.json(
          { error: 'You can only share properties you own' },
          { status: 403 },
        );
      }

      const taken = mine.filter(
        (p) => wanted.has(p.id) && p.managerId && p.managerId !== manager.id,
      );
      if (taken.length > 0) {
        return NextResponse.json(
          {
            error: `Another manager already looks after: ${taken.map((p) => p.name).join(', ')}`,
            code: 'ALREADY_MANAGED',
          },
          { status: 409 },
        );
      }

      const toShare = mine.filter((p) => wanted.has(p.id) && p.managerId !== manager.id);
      const toRemove = mine.filter((p) => !wanted.has(p.id) && p.managerId === manager.id);
      if (toShare.length > 0 && code.status !== 'ACTIVE') {
        return NextResponse.json(
          {
            error: 'This code is deactivated. Reactivate it before sharing more properties.',
            code: 'CODE_DEACTIVATED',
          },
          { status: 409 },
        );
      }

      await prisma.$transaction(async (tx) => {
        for (const property of [...toShare, ...toRemove]) {
          const sharing = toShare.includes(property);
          const nextManagerId = sharing ? manager.id : null;
          await tx.property.update({
            where: { id: property.id },
            data: { managerId: nextManagerId },
          });
          await tx.auditLog.create({
            data: {
              actorId: session.sub,
              action: 'PROPERTY_TRANSFERRED',
              entityType: 'Property',
              entityId: property.id,
              metadata: {
                propertyName: property.name,
                via: 'landlord-share',
                manager: {
                  from: property.managerId,
                  fromName: sharing ? null : manager.name,
                  to: nextManagerId,
                  toName: sharing ? manager.name : null,
                },
              },
            },
          });
          await moveStaffInPropertyThreads(tx, {
            propertyId: property.id,
            removed: sharing ? [] : [manager.id],
            added: sharing ? [manager.id] : [],
            current: [nextManagerId, session.sub],
          });
        }
      });

      const landlord = await prisma.user.findUnique({
        where: { id: session.sub },
        select: { name: true },
      });
      const from = landlord?.name ?? 'A landlord';
      if (toShare.length > 0) {
        await notifyUser(manager.id, {
          type: 'SYSTEM',
          title: 'Properties shared with you',
          body: `${from} shared ${toShare.length === 1 ? `"${toShare[0].name}"` : `${toShare.length} properties`} with you.`,
          link: '/dashboard/properties',
        });
      }
      if (toRemove.length > 0) {
        await notifyUser(manager.id, {
          type: 'SYSTEM',
          title: 'Properties taken back',
          body: `${from} took back ${toRemove.length === 1 ? `"${toRemove[0].name}"` : `${toRemove.length} properties`}.`,
          link: '/dashboard/properties',
        });
      }

      return NextResponse.json({
        data: { shared: toShare.length, removed: toRemove.length },
      });
    } catch (err) {
      return handleApiError(err);
    }
  },
  { roles: ['LANDLORD'] },
);
