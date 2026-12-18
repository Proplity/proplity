import type { Metadata } from 'next';
import { LegalPage } from '../components/LegalPage';
import { getPublicLegalDocument } from '@/lib/legalDocuments';
import { LEGAL_TITLES } from '@/lib/legalDefaults';

export const metadata: Metadata = { title: 'Privacy Policy' };

// Read on every request, so an admin's change shows at once and the build needs no database.
export const dynamic = 'force-dynamic';

export default async function Page() {
  return (
    <LegalPage title={LEGAL_TITLES.privacy} document={await getPublicLegalDocument('privacy')} />
  );
}
