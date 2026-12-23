// A `from`/`next` redirect query param is attacker-controlled input -- reject
// anything that isn't a same-origin relative path (a bare `//host` or
// `https://host` or backslash smuggling `/\host` value into the query string
// would otherwise send the browser off-site) before it's ever passed to router.push/replace.
//
// Browsers also delete tab, carriage-return and line-feed characters from a URL before reading
// it, so `/<TAB>/evil.com` is read as `//evil.com` and leaves the site. Every control character
// is refused, and the result is checked once more by resolving it the way a browser would.
export function safeRedirect(from: string | null): string | null {
  if (!from || !from.startsWith('/') || from.startsWith('//')) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(from)) return null;
  try {
    const base = 'http://redirect-check.invalid';
    if (new URL(from, base).origin !== base) return null;
  } catch {
    return null;
  }
  return from;
}
