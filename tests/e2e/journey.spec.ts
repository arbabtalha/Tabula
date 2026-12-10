import { test, expect } from '@playwright/test';

/**
 * E2E: the main journey in a real browser.
 * import sample → quality → clean (trim) → export → undo/redo.
 * PDF-report states are intentionally out of scope (not implemented).
 */
test('full journey: import → quality → clean → export', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1, .hero')).toBeVisible();

  // Load sample data
  await page.getByRole('button', { name: /load sample data/i }).click();
  const confirm = page.getByRole('button', { name: /import file/i });
  await expect(confirm).toBeEnabled({ timeout: 10_000 });
  await confirm.click();

  // Quality screen with stats
  await expect(page.getByRole('heading', { name: /quality/i })).toBeVisible();

  // Preview shows rows
  await page.getByRole('button', { name: /^data$/i }).click();
  await expect(page.getByText(/8 rows/i)).toBeVisible();

  // Cleaning: trim and apply (preview dialog → apply)
  await page.getByRole('button', { name: /^clean$/i }).click();
  await page.locator('#op-select').selectOption('trim');
  await page.getByRole('button', { name: /preview of changes/i }).click();
  await page.getByRole('button', { name: /^apply$/i }).click();

  // Export screen works
  await page.getByRole('button', { name: /^export$/i }).click();
  await expect(page.getByRole('button', { name: /download csv/i })).toBeVisible();

  // Undo available in history
  await page.getByRole('button', { name: /^history$/i }).click();
  await expect(page.getByRole('button', { name: /^undo$/i })).toBeEnabled();
});

test('switches to Urdu RTL', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(/select language/i).selectOption('ur');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('help lists honest privacy claims', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /help/i }).click();
  await expect(page.getByText(/never leaves/i).first()).toBeVisible();
});
