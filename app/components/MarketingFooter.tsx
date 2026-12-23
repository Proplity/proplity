import Link from 'next/link';
import { Logo } from './Logo';
import { subscriptionsEnabled } from '@/lib/subscriptions';
import { legalHref } from '@/lib/legalDefaults';

const linkClass = 'text-xs transition-colors hover:text-white';

/**
 * The footer shared by every public marketing page. Each link here points at a page that
 * exists. Add a page to the footer only once the page is built, so no link goes nowhere.
 * `onDemoClick` adds a "Demo" button on the page that has the demo video.
 */
export function MarketingFooter({ onDemoClick }: { onDemoClick?: () => void }) {
  return (
    <footer className="bg-gray-900 px-6 py-12 text-gray-400">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 md:grid-cols-4">
        <div>
          <Link href="/" aria-label="Proplity home" className="inline-flex">
            <Logo className="text-white" />
          </Link>
          <p className="mt-3 text-xs leading-relaxed text-gray-500">
            Nigeria&apos;s first AI-native property management platform. Built for the realities of
            the modern rental market.
          </p>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold text-white">Product</p>
          <ul className="space-y-2">
            <li>
              <Link href="/proplity-guide" className={linkClass}>
                Platform Guide
              </Link>
            </li>
            <li>
              <Link href="/#features" className={linkClass}>
                Features
              </Link>
            </li>
            {subscriptionsEnabled() && (
              <li>
                <Link href="/pricing" className={linkClass}>
                  Pricing
                </Link>
              </li>
            )}
            {onDemoClick && (
              <li>
                <button type="button" onClick={onDemoClick} className={linkClass}>
                  Demo
                </button>
              </li>
            )}
            <li>
              <Link href="/contact#faq" className={linkClass}>
                FAQ
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold text-white">Company</p>
          <ul className="space-y-2">
            <li>
              <Link href="/about" className={linkClass}>
                About Us
              </Link>
            </li>
            <li>
              <Link href="/contact" className={linkClass}>
                Contact
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold text-white">Legal</p>
          <ul className="space-y-2">
            <li>
              <Link href={legalHref('Privacy Policy') ?? '/privacy'} className={linkClass}>
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href={legalHref('Terms of Service') ?? '/terms'} className={linkClass}>
                Terms of Service
              </Link>
            </li>
            <li>
              <Link href="/privacy#your-data-rights" className={linkClass}>
                NDPR Compliance
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-5xl border-t border-gray-800 pt-6 text-center text-xs text-gray-600">
        © 2026 Proplity. All rights reserved.
      </div>
    </footer>
  );
}
