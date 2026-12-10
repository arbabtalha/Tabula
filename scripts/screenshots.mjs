/* Theme/RTL evidence screenshots via Playwright (run after build). */
import { chromium } from '@playwright/test';

const shots = [
  { name: 'import-light', setup: async () => {} },
  { name: 'import-dark', setup: async (p) => { await p.getByRole('button', { name: /switch theme/i }).click(); await p.getByRole('button', { name: /switch theme/i }).click(); } },
  { name: 'quality-light', setup: async (p) => {
      await p.getByRole('button', { name: /load sample data/i }).click();
      await p.getByRole('button', { name: /import file/i }).click();
    } },
  { name: 'clean-ur-rtl', setup: async (p) => {
      await p.getByLabel(/select language/i).selectOption('ur');
      await p.getByRole('button', { name: /نمونہ|load sample/i }).click();
      await p.getByRole('button', { name: /فائل درآمد/i }).click();
      await p.getByRole('button', { name: /صفائی/i }).click();
    } },
];

const browser = await chromium.launch();
for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:4173/');
  await shot.setup(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-evidence/${shot.name}.png`, fullPage: false });
  await page.close();
  console.log('shot', shot.name);
}
await browser.close();
