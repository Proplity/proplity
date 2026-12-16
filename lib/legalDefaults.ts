// The starting text of the Terms of Service and the Privacy Policy. These are DRAFTS for a lawyer:
// they describe what the app does today, and leave in [square brackets] what only the business can
// say. Admin > Terms & Privacy replaces them; the format is in lib/legalText.ts.

export const LEGAL_KEYS = ['terms', 'privacy'] as const;
export type LegalKey = (typeof LEGAL_KEYS)[number];

export const isLegalKey = (value: string): value is LegalKey =>
  (LEGAL_KEYS as readonly string[]).includes(value);

export const LEGAL_TITLES: Record<LegalKey, string> = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
};

export const LEGAL_BODY_LIMITS = { min: 100, max: 60_000 };

/** Where a footer link with this label goes, or null when there is no such page. */
export function legalHref(label: string): string | null {
  if (label === 'Terms of Service') return '/terms';
  if (label === 'Privacy Policy') return '/privacy';
  return null;
}

const TERMS = `These terms apply when you use Proplity, a property rental and management service for Nigeria run by [registered company name and address].

## 1. Who can use Proplity
You must be at least 18 years old and give accurate information about yourself. You are responsible for what is done through your account, so keep your password to yourself and tell us if you think someone else has used it.

## 2. What Proplity does
Proplity helps landlords, property managers, tenants and service providers list property, arrange viewings, apply for and manage rents, prepare rent agreements, record and make payments, and handle repairs.

Proplity is not the landlord, the tenant or an agent for either of them, unless we say so in writing. A tenancy is an agreement between the landlord and the tenant.

## 3. Listings and viewings
Whoever lists a property must have the right to let it and must describe it truthfully. We may review, hide or remove a listing.

A viewing is a request to see a property. Be on time, bring identification if asked, and cancel or reschedule through Proplity if you cannot come.

## 4. Applications and tenancies
Landlords and managers decide who they let to. When you apply, the information you give is shared with the people who manage that property so that they can assess your application.

## 5. Rent agreements and signatures
Agreements prepared on Proplity are built from templates. They are not legal advice. Read an agreement before you sign it, and take legal advice if you are unsure. Signing electronically means you accept the document. Stamping and registration remain the responsibility of the parties unless a stamp duty service has been bought through Proplity.

## 6. Payments and fees
Card payments are processed by our payment provider. Payments made by cash or bank transfer are recorded by the parties and count once confirmed. Some features are paid for with credits or a subscription; the price is shown before you buy. [Refund and cancellation policy to be confirmed.]

## 7. Repairs and service providers
Service providers are independent businesses. We are not responsible for the quality of their work beyond what the law requires.

## 8. Acceptable use
Do not:
- break the law, or discriminate unlawfully against anyone
- post false, misleading or abusive content, or a property you may not let
- use another person's information without permission
- try to get into accounts or data that are not yours, or disrupt the service

## 9. Suspension and closing your account
We may suspend or close an account that breaks these terms or puts others at risk. You may ask us to close your account. Records we are required to keep, such as payments and signed agreements, are kept.

## 10. Our responsibility
We work to keep Proplity available and accurate but cannot promise it will never fail. Nothing in these terms removes a right you have under Nigerian law. [Limitation of liability to be drafted by counsel.]

## 11. Changes
We may change these terms. The date at the top of this page shows when the text was last changed.

## 12. Law and disputes
These terms are governed by the laws of the Federal Republic of Nigeria. [Dispute resolution process to be confirmed.]

## 13. Contact
Reach us through the contact page. [Legal notices address to be confirmed.]`;

const PRIVACY = `This policy explains what Proplity does with your personal information. The data controller is [registered company name and address]. We intend it to meet the Nigeria Data Protection Act 2023.

## 1. What we collect
- Account details: your name, email address, phone number, role and password (stored in scrambled form, never as typed)
- Tenant profile and applications: year of birth, emergency contact, identity document, previous landlord contact and details of your move
- Property information: listings, photos, units, rents and documents
- Money records: invoices, payments, receipts, and bank account details for those who receive money
- Things you write or upload: messages, repair requests, photos, reviews and agreements with their signatures
- Technical details: sign-in attempts, and the IP address recorded with certain actions such as signing

## 2. Why we use it
To run your account, deliver the service you ask for, assess applications, keep payment and tenancy records, send you notices, keep the service secure and meet our legal duties.

## 3. Who sees it
- People involved in the same property: landlords, managers, their team, tenants and service providers see what their role needs
- Proplity administrators, to support users and check listings
- Companies that run parts of the service for us: hosting, database, file storage, email delivery and card payments
- Authorities, when the law requires it

Public listings and reviews can be seen by anyone. We do not sell your personal information.

## 4. Card details
Card payments go through our payment provider. We do not store your full card number.

## 5. Where it is kept
Some of the companies above keep data outside Nigeria. [Countries and safeguards to be confirmed.]

## 6. How long we keep it
We keep information while your account is open and for as long as it is needed for the reason it was collected or required by law. [Retention periods to be confirmed.]

## 7. Cookies
We use the cookies needed to keep you signed in. We do not use advertising or analytics cookies.

## 8. Your data rights
Under the Nigeria Data Protection Act you may ask to see, correct or delete your personal information, object to or limit how it is used, receive a copy of it, and withdraw consent. You may also complain to the Nigeria Data Protection Commission.

## 9. Security
Access is limited according to your role. No system is perfectly secure; tell us at once if you think your account has been misused.

## 10. Changes and contact
The date at the top of this page shows when the text was last changed. Reach us through the contact page. [Data protection officer contact to be confirmed.]`;

export const LEGAL_DEFAULTS: Record<LegalKey, string> = { terms: TERMS, privacy: PRIVACY };
