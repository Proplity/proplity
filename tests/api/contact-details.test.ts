import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { resetDb, testPrisma } from '../helpers/db';
import { createUser } from '../helpers/fixtures';
import { authCookie } from '../helpers/auth';
import { apiFetch } from '../helpers/client';

// The email, phone numbers and offices on the public Contact page: anyone reads them, only an
// admin changes them, and an empty value hides that item.

let adminId: string;
let admin: string;
let landlord: string;

const DETAILS = {
  email: 'support@acme-homes.test',
  phone: '+234 801 234 5678',
  whatsapp: '+234 802 345 6789',
  offices: [
    {
      city: 'Enugu',
      address: '9 Independence Layout, Enugu',
      phone: '',
      email: 'enugu@acme-homes.test',
    },
  ],
};
const save = (body: unknown, cookie = admin, headers: Record<string, string> = {}) =>
  apiFetch('/api/v1/admin/contact', { method: 'PUT', body, cookie, headers });

beforeAll(async () => {
  await resetDb();
  const a = await createUser(Role.ADMIN);
  adminId = a.id;
  admin = await authCookie(a.id, Role.ADMIN);
  const l = await createUser(Role.LANDLORD);
  landlord = await authCookie(l.id, Role.LANDLORD);
});

beforeEach(async () => {
  await testPrisma.contactDetails.deleteMany();
});

describe('the public Contact page', () => {
  it('shows the built-in details until an admin saves their own', async () => {
    const page = await apiFetch('/contact');
    expect(page.status).toBe(200);
    expect(page.body).toContain('hello@proplity.com');
    expect(page.body).toContain('Our Offices');
  });

  it('shows what the admin saved, and nothing of the built-in details', async () => {
    expect((await save(DETAILS)).status).toBe(200);
    const page = await apiFetch('/contact');
    expect(page.body).toContain('support@acme-homes.test');
    expect(page.body).toContain('Enugu');
    expect(page.body).toContain('href="tel:+2348012345678"');
    expect(page.body).toContain('href="https://wa.me/2348023456789"');
    expect(page.body).not.toContain('hello@proplity.com');
    expect(page.body).not.toContain('Port Harcourt');
  });

  it('leaves out whatever the admin cleared', async () => {
    await save({ email: '', phone: '', whatsapp: '', offices: [] });
    const page = await apiFetch('/contact');
    expect(page.status).toBe(200);
    expect(page.body).not.toContain('Direct Contact');
    expect(page.body).not.toContain('Chat on WhatsApp');
    expect(page.body).not.toContain('Our Offices');
    expect(page.body).toContain('Send Message');
  });

  it('never turns saved text into markup', async () => {
    await save({
      ...DETAILS,
      offices: [
        { city: '<img src=x onerror=alert(1)>', address: 'A street', phone: '', email: '' },
      ],
    });
    const page = await apiFetch('/contact');
    expect(page.body).not.toContain('<img src=x');
    expect(page.body).toContain('&lt;img src=x');
  });
});

describe('the admin API', () => {
  it('is for admins only', async () => {
    expect((await apiFetch('/api/v1/admin/contact')).status).toBe(401);
    expect((await apiFetch('/api/v1/admin/contact', { cookie: landlord })).status).toBe(403);
    expect((await save(DETAILS, landlord)).status).toBe(403);
    expect(await testPrisma.contactDetails.count()).toBe(0);
  });

  it('refuses a cross-site write and details that are not valid', async () => {
    const foreign = await save(DETAILS, admin, { Origin: 'https://evil.example' });
    expect(foreign.status).toBe(403);
    expect((await save({ ...DETAILS, email: 'not-an-email' })).status).toBe(400);
    expect((await save({ ...DETAILS, phone: '12' })).status).toBe(400);
    expect((await save({ ...DETAILS, whatsapp: 'call me!' })).status).toBe(400);
    expect(
      (await save({ ...DETAILS, offices: [{ city: '', address: 'x', phone: '', email: '' }] }))
        .status,
    ).toBe(400);
    const tooMany = Array.from({ length: 11 }, (_, i) => ({
      city: `City ${i}`,
      address: 'A street',
      phone: '',
      email: '',
    }));
    expect((await save({ ...DETAILS, offices: tooMany })).status).toBe(400);
    expect(await testPrisma.contactDetails.count()).toBe(0);
  });

  it('reads the built-in details first, then the saved ones, and keeps the replaced ones in the audit log', async () => {
    const first = await apiFetch('/api/v1/admin/contact', { cookie: admin });
    expect(first.body.data.updatedAt).toBeNull();
    expect(first.body.data.email).toBe('hello@proplity.com');
    expect(first.body.data.defaults.offices).toHaveLength(3);

    await save(DETAILS);
    await save({ ...DETAILS, email: 'second@acme-homes.test' });
    const after = await apiFetch('/api/v1/admin/contact', { cookie: admin });
    expect(after.body.data.email).toBe('second@acme-homes.test');
    expect(after.body.data.updatedAt).not.toBeNull();

    const logs = await testPrisma.auditLog.findMany({
      where: { action: 'CONTACT_DETAILS_UPDATED', actorId: adminId },
      orderBy: { createdAt: 'desc' },
    });
    expect((logs[0].metadata as { previous: { email: string } }).previous.email).toBe(
      'support@acme-homes.test',
    );
  });
});
