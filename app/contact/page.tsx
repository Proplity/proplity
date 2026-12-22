import { ContactPage } from '../components/ContactPage';
import { getPublicContactDetails } from '@/lib/contactDetails';

// The details come from the database (an admin edits them), so this page is not built in advance.
export const dynamic = 'force-dynamic';

export default async function Page() {
  return <ContactPage details={await getPublicContactDetails()} />;
}
