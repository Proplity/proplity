import Link from 'next/link';
import { AlertCircle, Clock } from 'lucide-react';
import { Logo } from './Logo';
import { LegalText } from './LegalText';
import type { LegalDocumentView } from '@/lib/legalDocuments';

/**
 * The public page for the Terms of Service or the Privacy Policy. `document` is null when the
 * text could not be read: the page then says it is coming soon and shows no text.
 */
export function LegalPage({
  title,
  document,
}: {
  title: string;
  document: LegalDocumentView | null;
}) {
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
        <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
        {!document ? (
          <div className="mt-6 rounded-xl border border-gray-200 bg-white p-8 text-center sm:p-12">
            <Clock className="mx-auto h-10 w-10 text-blue-600" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold text-gray-900">Coming soon</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-600">
              We are finishing this page and will publish it shortly. If you have a question in the
              meantime, please get in touch.
            </p>
            <Link
              href="/contact"
              className="mt-6 inline-block rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Contact us
            </Link>
          </div>
        ) : (
          <>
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
          </>
        )}
      </main>
    </div>
  );
}
