# Security and bug rescan, 2026-12-23 (ISS-174, ISS-175)

Scope: everything added since the second pass of the 2026-10-21 sweep ([security-audit-2026-10-21.md](./security-audit-2026-10-21.md), code as of `db45b5c`): 89 commits on `dev`, among them the rent agreements, credits, plans, team members, portfolio import, stamp duty, witness links, the admin host, the admin editors for contact details and legal text, the service worker and the home page search. Method: dependency alerts, a lint run over the whole repo, an inventory of all 151 route handlers, then reading the handlers and helpers that take input from outside or move money, and reproducing each suspected problem before changing anything. One reviewer; it is not a penetration test and it did not read every new handler line by line.

## Found and fixed

| ID      | Pri | What                                                                                                                                                                                 |
| ------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ISS-174 | P2  | A sign-in link could send a person to another site. `from=/<tab>/evil.com` passed `safeRedirect`, and browsers read it as `//evil.com`; the profile form's `next` was not checked    |
| ISS-175 | P2  | A 1 MB spreadsheet of 200,000 rows took 5.6 s and about 380 MB to read, and the 500-row limit was checked only afterwards, so any signed-up landlord or manager could exhaust memory |

Both are reproduced by tests that fail on the old code: the new cases in `tests/security/injection-smuggling.test.ts`, `tests/unit/xlsxGuard.test.ts` and one API test in `tests/api/portfolio-import.test.ts`.

## Checked and found sound

- **Sign-in:** one implementation for both endpoints; the same answer and the same bcrypt work for a wrong password, an unknown address and an account of the wrong kind; a per-address and a per-account budget; the attempt is reserved under an advisory lock before the slow work. Tokens: 15-minute JWT, 256-bit random refresh tokens stored hashed.
- **`withAuth`:** cross-origin check on every write, the account re-read on every call (suspension and role changes apply at once), the admin-host split, and the role list.
- **Public routes with no `withAuth`** (22): the new ones are `plans` (public catalogue), `witness/[token]` (64-hex token stored as a hash, expiry, withdrawn check, 60 calls an hour per address, one signature only, row lock shared with the parties) and the two sign-in endpoints. `setup` is one-time and race-safe; `cron` compares its secret in constant time and the app will not start in production without it; `dev/emails` and `dev/mock-checkout` answer 404 unless their flags are on.
- **Agreements and credits:** the main agreement route (read, create, edit) goes through `accessibleRent` (a tenant sees only their own rent and only an issued agreement; the property team needs `canManageProperty`), and a credit spend takes the per-account lock and checks the balance inside the same transaction as the agreement it pays for.
- **Webhook:** HMAC over the raw body before parsing, constant-time compare, unique reference so a redelivery cannot credit twice, invoice row lock, mismatches written to the audit log.
- **Emails:** every part of the body is HTML-escaped; links are built from `NEXT_PUBLIC_APP_URL` or the platform's own variable in production, never from the request's Host header.
- **Files:** a private file answers 404 to anyone unrelated; only inline-safe types are served inline; `nosniff`; `private, no-store`.
- **Text typed by admins** (Terms, Privacy): parsed into headings, lists and paragraphs and rendered as text, never as HTML. `dangerouslySetInnerHTML` is used only for the in-app guide and the chart style block.
- **Registration:** `ADMIN` cannot be chosen; a manager needs an invite code.
- **Lint:** 0 errors; 27 warnings (unused imports and variables, one `set-state-in-effect`), none of them a defect.

## Noted, not changed

- **First-run setup has no token unless `SETUP_TOKEN` is set.** On a database with no admin yet, whoever reaches `/setup` first becomes the administrator. Set `SETUP_TOKEN` on production, or create the admin before the address is public.
- **The mock card gateway marks any invoice paid** for anyone who knows its id (`POST /dev/mock-checkout/complete` has no session by design). It is off when `PAYSTACK_SECRET_KEY` is set, and `NEXT_PUBLIC_PAYMENTS_MOCK_ENABLED` must be off before real users arrive.
- `PATCH /auth/me` does not re-check suspension, so a suspended person can edit their own profile until their 15-minute token ends. No data of anyone else is reachable.
- About 30 list handlers return every row of their scope with no `take` (messages in a thread, a property's units, applications). Each is scoped to the caller or to one property; none is public. A long-running building could make one slow.
- The Content-Security-Policy has no `script-src` (the app relies on inline scripts), so it limits framing and form targets only.
- The service worker caches the HTML of any page that answered 200 and serves it when the network is slow or down. The dashboard HTML holds no account data (it is read through the API, which the worker never caches), but a page cached before sign-out stays on that device.

## Dependencies

48 Dependabot alerts were open (none from code scanning; secret scanning is off for the repository). By package, with what is installed and whether the weak part is reachable:

| Package (alerts)                                              | Installed    | Fixed in             | Reachable from the app?                                                                                                                        |
| ------------------------------------------------------------- | ------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `zod` (1, high, direct)                                       | 4.4.3        | 4.6.6                | Yes, in principle: a very large array in a request body is held in memory while it is checked. Vercel caps a body at 4.5 MB                    |
| `undici` (5) via `@vercel/blob`                               | 6.29.0       | 6.29.1               | Only through responses from Vercel's own storage service                                                                                       |
| `follow-redirects` (1) via `axios`                            | 1.16.1       | 1.16.2               | Only on a redirect to another host; the browser build uses XHR                                                                                 |
| `unzipper` (1) via `exceljs`                                  | 0.10.14      | 0.12.5               | The weakness is writing an archive to disk; `exceljs` reads in memory. The unpacked size is now capped (ISS-175)                               |
| `fast-uri`, `effect`, `mysql2`, `semver`, `cross-spawn` (13)  | see lockfile | newer patch versions | No: Prisma's command-line tooling, Babel, Stryker. `mysql2` needs a MySQL server in `NO_BACKSLASH_ESCAPES` mode; `cross-spawn` is Windows-only |
| `tar` (19), `vite` (7), `minimatch` (2), `@vitest/mocker` (2) | dev only     | newer versions       | No: test and build tooling on a developer machine or in CI. The `vite` alert is about a dev server exposed to a network, which `vitest` is not |

Two more alerts were published later the same day (ISS-177): `axios` (high; needs the fetch adapter, an abort signal and a second weakness, none of which the browser client has) and `semver` (medium; needs untrusted version ranges). Moved to 1.21.0 and 7.8.6.

## Not covered

- A line-by-line read of the other new handlers: witness invitations, the agreement PDF, issue, confirm, void, stamp duty, the admin editors for plans, services, jurisdictions and templates, and `rents/[id]`. Their access rule is the one above and each has API tests.
- The screens' own client-side checks (the server decides in every case read).
- The live Paystack call, the production environment variables, and email DNS (SPF and DKIM).
- Whether real email delivery works on the test site now that the test inbox is off.
