import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import {
  Role,
  UserStatus,
  PaymentFrequency,
  RentStatus,
  LateFeeType,
  MaintenancePriority,
  MaintenanceStatus,
  RepairConfirmationStatus,
  ScheduleFrequency,
  InvoiceType,
  InvoiceStatus,
  AccessCodeStatus,
  ConversationType,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { testPrisma } from './db';
import { toLocalDateKey, viewingInstant } from '../../lib/viewingSlots';
import { DEFAULT_PLANS } from '../../lib/planDefaults';

let counter = 0;
function unique(prefix: string) {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}`;
}

/** Default password for every fixture user, matching the seeded dev accounts. */
export const FIXTURE_PASSWORD = 'Password123!';
let cachedPasswordHash: string | null = null;
async function passwordHash() {
  if (!cachedPasswordHash) cachedPasswordHash = await bcrypt.hash(FIXTURE_PASSWORD, 12);
  return cachedPasswordHash;
}

export async function createUser(
  role: Role = Role.TENANT,
  overrides: Partial<{
    email: string;
    name: string;
    status: UserStatus;
    phoneNumber: string | null;
    organisationId: string | null;
  }> = {},
) {
  return testPrisma.user.create({
    data: {
      organisationId: overrides.organisationId ?? null,
      email: overrides.email ?? `${unique(role.toLowerCase())}@test.local`,
      name: overrides.name ?? `Test ${role}`,
      passwordHash: await passwordHash(),
      role,
      status: overrides.status ?? UserStatus.ACTIVE,
      phoneNumber: overrides.phoneNumber ?? null,
    },
  });
}

/** Mirrors verify-email's own token hashing so the route can find what we create here. */
export async function createVerificationToken(
  userId: string,
  overrides: Partial<{ expiresAt: Date }> = {},
) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const record = await testPrisma.verificationToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: overrides.expiresAt ?? new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  return { rawToken, record };
}

/** Mirrors reset-password's own token hashing so the route can find what we create here. */
export async function createPasswordResetToken(
  userId: string,
  overrides: Partial<{ expiresAt: Date }> = {},
) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const record = await testPrisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: overrides.expiresAt ?? new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  return { rawToken, record };
}

/** Seeds LoginAttempt rows directly to simulate an identifier whose rate limit is already exhausted. */
export async function fillRateLimit(identifier: string, count = 5) {
  await testPrisma.loginAttempt.createMany({
    data: Array.from({ length: count }, () => ({ identifier })),
  });
}

export async function createProperty(
  overrides: Partial<{
    name: string;
    address: string;
    city: string;
    state: string;
    managerId: string | null;
    landlordId: string | null;
    createdById: string | null;
    isPublished: boolean;
    managementOnly: boolean;
    moderationStatus: 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED';
    metadata: any;
  }> = {},
) {
  return testPrisma.property.create({
    data: {
      name: overrides.name ?? unique('Property'),
      address: overrides.address ?? '1 Test Street',
      city: overrides.city ?? 'Lagos',
      state: overrides.state ?? 'Lagos',
      managerId: overrides.managerId ?? null,
      landlordId: overrides.landlordId ?? null,
      createdById: overrides.createdById ?? null,
      isPublished: overrides.isPublished ?? false,
      managementOnly: overrides.managementOnly ?? false,
      moderationStatus:
        overrides.moderationStatus ?? (overrides.isPublished ? 'APPROVED' : 'PENDING_REVIEW'),
      ...(overrides.metadata !== undefined ? { metadata: overrides.metadata } : {}),
    },
  });
}

export async function createUnit(
  propertyId: string,
  overrides: Partial<{
    unitNumber: string;
    bedrooms: number;
    rentAmount: number;
    squareFeet: number | null;
    amenities: string[];
  }> = {},
) {
  return testPrisma.unit.create({
    data: {
      propertyId,
      unitNumber: overrides.unitNumber ?? unique('Unit'),
      bedrooms: overrides.bedrooms ?? 2,
      rentAmount: overrides.rentAmount ?? 1_000_000,
      squareFeet: overrides.squareFeet ?? null,
      ...(overrides.amenities ? { amenities: overrides.amenities } : {}),
    },
  });
}

export async function createRent(
  unitId: string,
  tenantId: string,
  overrides: Partial<{
    startDate: Date;
    endDate: Date;
    rentAmount: number;
    paymentFrequency: PaymentFrequency;
    deposit: number;
    status: RentStatus;
    gracePeriodDays: number;
    lateFeeType: LateFeeType;
    lateFeePercentage: number;
    lateFeeFlatAmount: number;
  }> = {},
) {
  return testPrisma.rent.create({
    data: {
      unitId,
      tenantId,
      startDate: overrides.startDate ?? new Date(),
      endDate: overrides.endDate ?? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      rentAmount: overrides.rentAmount ?? 1_000_000,
      paymentFrequency: overrides.paymentFrequency ?? PaymentFrequency.ANNUAL,
      deposit: overrides.deposit ?? 200_000,
      status: overrides.status ?? RentStatus.ACTIVE,
      ...(overrides.gracePeriodDays !== undefined
        ? { gracePeriodDays: overrides.gracePeriodDays }
        : {}),
      ...(overrides.lateFeeType !== undefined ? { lateFeeType: overrides.lateFeeType } : {}),
      ...(overrides.lateFeePercentage !== undefined
        ? { lateFeePercentage: overrides.lateFeePercentage }
        : {}),
      ...(overrides.lateFeeFlatAmount !== undefined
        ? { lateFeeFlatAmount: overrides.lateFeeFlatAmount }
        : {}),
    },
  });
}

export async function createMaintenanceCategory(
  overrides: Partial<{ name: string; isActive: boolean }> = {},
) {
  return testPrisma.maintenanceCategory.create({
    data: {
      name: overrides.name ?? unique('Category'),
      isActive: overrides.isActive ?? true,
    },
  });
}

export async function createMaintenanceRequest(
  unitId: string,
  // Null for a work order: a repair the property team raised itself.
  tenantId: string | null,
  overrides: Partial<{
    createdById: string | null;
    title: string;
    description: string;
    categoryId: string | null;
    vendorId: string | null;
    priority: MaintenancePriority;
    status: MaintenanceStatus;
    // Repair follow-through: the vendor's photos, the tenant's answer and the team's sign-off.
    afterPhotoUrls: string[];
    beforePhotoUrls: string[];
    confirmationStatus: RepairConfirmationStatus;
    disputeReason: string | null;
    approvedAt: Date | null;
    finalCost: number | null;
    completedAt: Date | null;
  }> = {},
) {
  return testPrisma.maintenanceRequest.create({
    data: {
      unitId,
      tenantId,
      createdById: overrides.createdById ?? null,
      title: overrides.title ?? 'Leaky faucet',
      description: overrides.description ?? 'The kitchen faucet is leaking.',
      categoryId: overrides.categoryId ?? null,
      vendorId: overrides.vendorId ?? null,
      priority: overrides.priority ?? MaintenancePriority.MEDIUM,
      status: overrides.status ?? MaintenanceStatus.SUBMITTED,
      afterPhotoUrls: overrides.afterPhotoUrls,
      beforePhotoUrls: overrides.beforePhotoUrls,
      confirmationStatus: overrides.confirmationStatus,
      disputeReason: overrides.disputeReason,
      approvedAt: overrides.approvedAt,
      finalCost: overrides.finalCost,
      completedAt: overrides.completedAt,
    },
  });
}

export async function createMaintenanceSchedule(
  unitId: string,
  categoryId: string,
  overrides: Partial<{ frequency: ScheduleFrequency; nextDueDate: Date }> = {},
) {
  return testPrisma.maintenanceSchedule.create({
    data: {
      unitId,
      categoryId,
      frequency: overrides.frequency ?? ScheduleFrequency.MONTHLY,
      nextDueDate: overrides.nextDueDate ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
}

export async function createInvoice(
  overrides: Partial<{
    rentId: string | null;
    maintenanceRequestId: string | null;
    userId: string | null;
    type: InvoiceType;
    amount: number;
    dueDate: Date;
    status: InvoiceStatus;
    description: string;
  }> = {},
) {
  return testPrisma.invoice.create({
    data: {
      rentId: overrides.rentId ?? null,
      maintenanceRequestId: overrides.maintenanceRequestId ?? null,
      userId: overrides.userId ?? null,
      type: overrides.type ?? InvoiceType.RENT,
      amount: overrides.amount ?? 100_000,
      dueDate: overrides.dueDate ?? new Date(),
      status: overrides.status ?? InvoiceStatus.UNPAID,
      description: overrides.description,
    },
  });
}

export async function createAccessCode(
  unitId: string,
  createdById: string,
  overrides: Partial<{
    code: string;
    guestName: string;
    validFrom: Date;
    validUntil: Date | null;
    status: AccessCodeStatus;
    singleUse: boolean;
  }> = {},
) {
  return testPrisma.accessCode.create({
    data: {
      unitId,
      createdById,
      code: overrides.code ?? unique('CODE'),
      guestName: overrides.guestName,
      validFrom: overrides.validFrom ?? new Date(Date.now() - 60_000),
      validUntil: overrides.validUntil ?? null,
      status: overrides.status ?? AccessCodeStatus.ACTIVE,
      ...(overrides.singleUse !== undefined ? { singleUse: overrides.singleUse } : {}),
    },
  });
}

export async function createNotification(
  recipientId: string,
  overrides: Partial<{
    type: NotificationType;
    title: string;
    body: string;
    link: string | null;
    isRead: boolean;
    createdAt: Date;
  }> = {},
) {
  return testPrisma.notification.create({
    data: {
      recipientId,
      type: overrides.type ?? NotificationType.SYSTEM,
      title: overrides.title ?? 'Test notification',
      body: overrides.body ?? 'Test notification body',
      link: overrides.link ?? null,
      isRead: overrides.isRead ?? false,
      ...(overrides.createdAt ? { createdAt: overrides.createdAt } : {}),
    },
  });
}

export async function createConversation(
  type: ConversationType,
  participantIds: string[],
  overrides: Partial<{
    title: string;
    propertyId: string;
    rentId: string;
    maintenanceRequestId: string;
  }> = {},
) {
  return testPrisma.conversation.create({
    data: {
      type,
      title: overrides.title,
      propertyId: overrides.propertyId,
      rentId: overrides.rentId,
      maintenanceRequestId: overrides.maintenanceRequestId,
      participants: { create: participantIds.map((userId) => ({ userId })) },
    },
  });
}

export async function createBankAccount(
  userId: string,
  overrides: Partial<{
    accountNumber: string;
    bankCode: string;
    bankName: string;
    accountName: string;
    isDefault: boolean;
  }> = {},
) {
  return testPrisma.bankAccount.create({
    data: {
      userId,
      accountNumber: overrides.accountNumber ?? '0123456789',
      bankCode: overrides.bankCode ?? '058',
      bankName: overrides.bankName ?? 'Guaranty Trust Bank',
      accountName: overrides.accountName ?? 'Test Vendor Account',
      isDefault: overrides.isDefault ?? true,
    },
  });
}

/** A bookable viewing time: 10:00 AM Lagos time, `daysAhead` days out, moved off a Sunday. */
export function bookableViewingTime(daysAhead = 3): string {
  const day = new Date();
  day.setDate(day.getDate() + daysAhead);
  if (day.getDay() === 0) day.setDate(day.getDate() + 1);
  return viewingInstant(toLocalDateKey(day), '10:00').toISOString();
}

/** Writes the platform settings row (resetDb empties it): e.g. the retention switch an admin flips. */
export async function setSystemSettings(data: Prisma.SystemSettingsUncheckedUpdateInput) {
  return testPrisma.systemSettings.upsert({
    where: { id: 'global' },
    update: data,
    create: { id: 'global', ...(data as Prisma.SystemSettingsUncheckedCreateInput) },
  });
}

/** Puts the default plans in the table (the app seeds them itself on first use; tests that write
 *  a Subscription directly need the rows first). Returns them by key. */
export async function seedPlans() {
  await testPrisma.plan.createMany({ data: DEFAULT_PLANS, skipDuplicates: true });
  const plans = await testPrisma.plan.findMany();
  return Object.fromEntries(plans.map((p) => [p.key, p])) as Record<string, (typeof plans)[number]>;
}
