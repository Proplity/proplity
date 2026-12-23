import { test, expect, type Page } from '@playwright/test';

// Needs a reachable, seeded database -- the landing page's featured
// section shows real published properties, not sample data.

// Opens the home page and waits for the featured section to be on screen. The
// page is streamed: the server's markup arrives in a hidden block and is moved
// into place shortly after, and the browser can draw its own copy before that
// happens. A plain `#properties` can then match the hidden copy, or both.
async function openHome(page: Page) {
  await page.goto('/');
  const section = page.locator('#properties:visible');
  await expect(section).toBeVisible();
  return section;
}

test('featured property opens in a popup with arrows, and only View Details navigates', async ({
  page,
}) => {
  const section = await openHome(page);
  const cards = section.getByRole('button');
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();
  expect(total).toBeGreaterThan(1);

  const firstTitle = await cards.first().locator('h3').innerText();
  await cards.first().click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('h3')).toHaveText(firstTitle);
  await expect(page).toHaveURL(/\/$/);

  await dialog.getByRole('button', { name: 'Next property' }).click();
  await expect(dialog.locator('h3')).not.toHaveText(firstTitle);
  await expect(dialog.getByText(`2 / ${total}`)).toBeVisible();

  await page.keyboard.press('ArrowLeft');
  await expect(dialog.locator('h3')).toHaveText(firstTitle);

  await dialog.getByRole('button', { name: 'Previous property' }).click();
  await expect(dialog.getByText(`${total} / ${total}`)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await cards.first().click();
  await dialog.getByRole('link', { name: /View Details/ }).click();
  await expect(page).toHaveURL(/\/properties\/[0-9a-f-]{36}$/);
  await expect(page.getByText('This property is not available')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: firstTitle }).first()).toBeVisible();
});

test("a featured card's own View Details button goes straight to a real property page", async ({
  page,
}) => {
  const section = await openHome(page);
  await section
    .getByRole('link', { name: /View Details/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/properties\/[0-9a-f-]{36}$/);
  await expect(page.getByText('This property is not available')).toHaveCount(0);
});

test('the home page search bar finds properties by location and can be cleared', async ({
  page,
}) => {
  const section = await openHome(page);
  const cards = section.getByRole('button').filter({ has: page.locator('h3') });
  await expect(cards.first()).toBeVisible();
  const firstTitle = await cards.first().locator('h3').innerText();

  // A real property's name finds it again, under a "Results for" heading.
  const searchBox = page.getByRole('searchbox', { name: 'Search properties by location' });
  await searchBox.fill(firstTitle);
  await searchBox.press('Enter');
  await expect(section.getByRole('heading', { level: 2 })).toContainText('Results for');
  await expect(section.getByText(/propert(y matches|ies match)/)).toBeVisible();
  await expect(section.getByRole('heading', { level: 3, name: firstTitle }).first()).toBeVisible();

  // Nothing matches: it says so, and Clear search brings the featured list back.
  await searchBox.fill('zzqxjv');
  await searchBox.press('Enter');
  await expect(section.getByText(/No properties match/)).toBeVisible();
  await expect(cards).toHaveCount(0);
  await section.getByRole('button', { name: 'Clear search' }).click();
  await expect(section.getByRole('heading', { level: 2 })).toHaveText(/Featured Properties/);
  await expect(cards.first()).toBeVisible();
  await expect(searchBox).toHaveValue('');
});
