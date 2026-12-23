import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { resetDb, testPrisma } from '../helpers/db';
import { createProperty, createUser } from '../helpers/fixtures';
import { authCookie } from '../helpers/auth';
import { apiFetch } from '../helpers/client';

let n = 0;
async function linked(
  landlordId: string,
  managerId: string,
  status: 'ACTIVE' | 'DEACTIVATED' = 'ACTIVE',
) {
  n += 1;
  return testPrisma.managerInviteCode.create({
    data: {
      code: `LLD-SH${String(n).padStart(2, '0')}-ZZ`,
      landlordId,
      linkedManagerId: managerId,
      linkedAt: new Date(),
      status,
    },
  });
}

describe('a landlord shares properties with a linked manager (ISS-168)', () => {
  beforeAll(async () => {
    await resetDb();
  });

  it('gives the ticked properties to the manager, then takes one back', async () => {
    const landlord = await createUser(Role.LANDLORD, { name: 'Share Landlord' });
    const manager = await createUser(Role.MANAGER, { name: 'Share Manager' });
    const a = await createProperty({ landlordId: landlord.id, name: 'Alpha Court' });
    const b = await createProperty({ landlordId: landlord.id, name: 'Beta House' });
    const code = await linked(landlord.id, manager.id);
    const cookie = await authCookie(landlord.id, landlord.role);

    const put = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, {
      method: 'PUT',
      cookie,
      body: { propertyIds: [a.id, b.id] },
    });
    expect(put.status).toBe(200);
    expect(put.body.data).toEqual({ shared: 2, removed: 0 });
    const rows = await testPrisma.property.findMany({ where: { id: { in: [a.id, b.id] } } });
    expect(rows.every((p) => p.managerId === manager.id)).toBe(true);
    const audits = await testPrisma.auditLog.findMany({
      where: { action: 'PROPERTY_TRANSFERRED', entityId: { in: [a.id, b.id] } },
    });
    expect(audits).toHaveLength(2);
    expect(await testPrisma.notification.count({ where: { recipientId: manager.id } })).toBe(1);

    const get = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, { cookie });
    expect(get.status).toBe(200);
    expect(get.body.data.manager.name).toBe('Share Manager');
    expect(get.body.data.properties.map((p: { shared: boolean }) => p.shared)).toEqual([
      true,
      true,
    ]);

    const back = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, {
      method: 'PUT',
      cookie,
      body: { propertyIds: [a.id] },
    });
    expect(back.body.data).toEqual({ shared: 0, removed: 1 });
    const afterB = await testPrisma.property.findUnique({ where: { id: b.id } });
    expect(afterB?.managerId).toBeNull();
    const afterA = await testPrisma.property.findUnique({ where: { id: a.id } });
    expect(afterA?.managerId).toBe(manager.id);
  });

  it('refuses a property the landlord does not own', async () => {
    const landlord = await createUser(Role.LANDLORD);
    const other = await createUser(Role.LANDLORD);
    const manager = await createUser(Role.MANAGER);
    const theirs = await createProperty({ landlordId: other.id });
    const code = await linked(landlord.id, manager.id);
    const res = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, {
      method: 'PUT',
      cookie: await authCookie(landlord.id, landlord.role),
      body: { propertyIds: [theirs.id] },
    });
    expect(res.status).toBe(403);
    const row = await testPrisma.property.findUnique({ where: { id: theirs.id } });
    expect(row?.managerId).toBeNull();
  });

  it('leaves a property another manager looks after alone', async () => {
    const landlord = await createUser(Role.LANDLORD);
    const manager = await createUser(Role.MANAGER);
    const rival = await createUser(Role.MANAGER, { name: 'Rival Manager' });
    const held = await createProperty({ landlordId: landlord.id, managerId: rival.id });
    const code = await linked(landlord.id, manager.id);
    const cookie = await authCookie(landlord.id, landlord.role);

    const res = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, {
      method: 'PUT',
      cookie,
      body: { propertyIds: [held.id] },
    });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ALREADY_MANAGED');
    const list = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, { cookie });
    expect(list.body.data.properties[0].managedBy.name).toBe('Rival Manager');
  });

  it('needs a manager who used the code, and only the landlord who issued it', async () => {
    const landlord = await createUser(Role.LANDLORD);
    const stranger = await createUser(Role.LANDLORD);
    const manager = await createUser(Role.MANAGER);
    const unused = await testPrisma.managerInviteCode.create({
      data: { code: 'LLD-SHXX-UU', landlordId: landlord.id },
    });
    const used = await linked(landlord.id, manager.id);

    const notLinked = await apiFetch(`/api/v1/manager-codes/${unused.id}/properties`, {
      cookie: await authCookie(landlord.id, landlord.role),
    });
    expect(notLinked.status).toBe(409);
    expect(notLinked.body.code).toBe('NOT_LINKED');

    const notYours = await apiFetch(`/api/v1/manager-codes/${used.id}/properties`, {
      cookie: await authCookie(stranger.id, stranger.role),
    });
    expect(notYours.status).toBe(404);

    const asManager = await apiFetch(`/api/v1/manager-codes/${used.id}/properties`, {
      method: 'PUT',
      cookie: await authCookie(manager.id, manager.role),
      body: { propertyIds: [] },
    });
    expect(asManager.status).toBe(403);
  });

  it('lets a landlord take properties back from a deactivated code but not share more', async () => {
    const landlord = await createUser(Role.LANDLORD);
    const manager = await createUser(Role.MANAGER);
    const shared = await createProperty({ landlordId: landlord.id, managerId: manager.id });
    const fresh = await createProperty({ landlordId: landlord.id });
    const code = await linked(landlord.id, manager.id, 'DEACTIVATED');
    const cookie = await authCookie(landlord.id, landlord.role);

    const more = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, {
      method: 'PUT',
      cookie,
      body: { propertyIds: [shared.id, fresh.id] },
    });
    expect(more.status).toBe(409);
    expect(more.body.code).toBe('CODE_DEACTIVATED');

    const take = await apiFetch(`/api/v1/manager-codes/${code.id}/properties`, {
      method: 'PUT',
      cookie,
      body: { propertyIds: [] },
    });
    expect(take.status).toBe(200);
    expect(
      (await testPrisma.property.findUnique({ where: { id: shared.id } }))?.managerId,
    ).toBeNull();
  });
});
