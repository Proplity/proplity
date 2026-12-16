import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { resetDb, testPrisma } from '../helpers/db';
import { createUser } from '../helpers/fixtures';
import { authCookie } from '../helpers/auth';
import { apiFetch } from '../helpers/client';

// The Terms of Service and Privacy Policy pages (ISS-169): anyone can read them, only an admin
// changes them, and they say "Draft" until the admin marks them reviewed by a lawyer.

let adminId: string;
let admin: string;
let landlord: string;

const TEXT = `## Our rules\n${'Be fair to one another. '.repeat(8)}`;
const save = (key: string, body: unknown, cookie = admin, headers: Record<string, string> = {}) =>
  apiFetch(`/api/v1/admin/legal/${key}`, { method: 'PUT', body, cookie, headers });

beforeAll(async () => {
  await resetDb();
  const a = await createUser(Role.ADMIN);
  adminId = a.id;
  admin = await authCookie(a.id, Role.ADMIN);
  const l = await createUser(Role.LANDLORD);
  landlord = await authCookie(l.id, Role.LANDLORD);
});

beforeEach(async () => {
  await testPrisma.legalDocument.deleteMany();
});

describe('the public pages', () => {
  it('show the built-in draft to a visitor, marked as a draft', async () => {
    const terms = await apiFetch('/terms');
    expect(terms.status).toBe(200);
    expect(terms.body).toContain('Who can use Proplity');
    expect(terms.body).toContain('a lawyer has not reviewed this text');

    const privacy = await apiFetch('/privacy');
    expect(privacy.status).toBe(200);
    expect(privacy.body).toContain('id="your-data-rights"');
  });

  it('show what the admin saved, without the draft note once it is reviewed', async () => {
    expect((await save('terms', { body: TEXT, reviewed: true })).status).toBe(200);
    const page = await apiFetch('/terms');
    expect(page.body).toContain('Our rules');
    expect(page.body).not.toContain('Who can use Proplity');
    expect(page.body).not.toContain('a lawyer has not reviewed this text');
  });

  it('never turn saved text into markup', async () => {
    await save('privacy', { body: `<img src=x onerror=alert(1)> ${TEXT}`, reviewed: false });
    const page = await apiFetch('/privacy');
    expect(page.body).not.toContain('<img src=x');
    expect(page.body).toContain('&lt;img src=x');
  });
});

describe('the admin API', () => {
  it('is for admins only', async () => {
    expect((await apiFetch('/api/v1/admin/legal')).status).toBe(401);
    expect((await apiFetch('/api/v1/admin/legal', { cookie: landlord })).status).toBe(403);
    expect((await save('terms', { body: TEXT, reviewed: true }, landlord)).status).toBe(403);
    expect(await testPrisma.legalDocument.count()).toBe(0);
  });

  it('refuses a cross-site write, an unknown page and a text that is too short', async () => {
    const foreign = await save('terms', { body: TEXT, reviewed: true }, admin, {
      Origin: 'https://evil.example',
    });
    expect(foreign.status).toBe(403);
    expect((await save('cookies', { body: TEXT, reviewed: true })).status).toBe(404);
    expect((await save('terms', { body: '   ', reviewed: true })).status).toBe(400);
    expect(await testPrisma.legalDocument.count()).toBe(0);
  });

  it('lists both pages with their drafts, and keeps the replaced wording in the audit log', async () => {
    await save('terms', { body: TEXT, reviewed: false });
    await save('terms', { body: `${TEXT} Second.`, reviewed: true });

    const list = await apiFetch('/api/v1/admin/legal', { cookie: admin });
    expect(list.body.data.map((d: { key: string }) => d.key)).toEqual(['terms', 'privacy']);
    expect(list.body.data[0]).toMatchObject({ body: `${TEXT} Second.`, reviewed: true });
    expect(list.body.data[0].defaultBody).toContain('Who can use Proplity');

    const logs = await testPrisma.auditLog.findMany({
      where: { action: 'LEGAL_DOCUMENT_UPDATED', actorId: adminId },
      orderBy: { createdAt: 'desc' },
    });
    expect((logs[0].metadata as { previousBody: string }).previousBody).toBe(TEXT.trim());
  });
});
