import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { Logo } from './Logo';
import { LegalText } from './LegalText';
import type { LegalDocumentView } from '@/lib/legalDocuments';

/** The public page for the Terms of Service or the Privacy Policy. */
export function LegalPage({ document }: { document: LegalDocumentView }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-4 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link href="/" aria-label="Back to home">
            <Logo />
          </Link>
          <nav className="flex gap-4 text-sm font-medium text-blue-600">
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/contact" className="hover:underline">
              Contact
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold text-gray-900">{document.title}</h1>
        {document.updatedAt && (
          <p className="mt-2 text-sm text-gray-500">
            Last changed{' '}
            {document.updatedAt.toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              timeZone: 'Africa/Lagos',
            })}
          </p>
        )}
        {!document.reviewed && (
          <div
            role="note"
            className="mt-6 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            Draft: a lawyer has not reviewed this text yet, and parts of it are still to be
            confirmed.
          </div>
        )}
        <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6 sm:p-8">
          <LegalText body={document.body} />
        </div>
      </main>
    </div>
  );
}
