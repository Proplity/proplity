import { expect, test as base, type Page } from '@playwright/test';

export * from '@playwright/test';

// Pages are streamed behind a loading screen (`app/loading.tsx`, `app/dashboard/loading.tsx`), so a
// page is not always finished when its load event fires:
// - The server's markup arrives in a hidden block, `<div hidden id="S:0">`, and React moves it into
//   place shortly after. Sometimes the browser has drawn its own copy by then, and the hidden one
//   stays a little longer. Until it is gone a locator can match the copy that is about to move, or
//   both ("Element is not attached to the DOM", "resolved to 2 elements").
// - A `redirect()` reached after the loading screen was sent is carried out by the browser, from a
//   refresh tag, up to a second later. Acting before then fails with "Execution context was
//   destroyed".
export async function waitForStreamedContent(page: Page) {
  await expect(page.locator('meta#__next-page-redirect')).toHaveCount(0);
  await page.waitForLoadState('load');
  await expect(page.locator('div[hidden][id^="S:"]')).toHaveCount(0);
}

// Specs import `test` from here. Its `page` waits for the above after `goto`, `reload` and
// `waitForURL`. After any other full page load (a plain link, a redirect checked only with
// `toHaveURL`), call `waitForStreamedContent` yourself.
export const test = base.extend({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);
    const waitForURL = page.waitForURL.bind(page);

    page.goto = async (url, options) => {
      const response = await goto(url, options);
      await waitForStreamedContent(page);
      return response;
    };
    page.reload = async (options) => {
      const response = await reload(options);
      await waitForStreamedContent(page);
      return response;
    };
    page.waitForURL = async (url, options) => {
      await waitForURL(url, options);
      await waitForStreamedContent(page);
    };

    await provide(page);
  },
});
