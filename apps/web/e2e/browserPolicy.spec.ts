import { expect, test } from '@playwright/test';
import { accountFixture } from './accountFixture.js';
import { fillRegistration } from './accountChecks.js';

for (const prod of [true, false]) {
  test(`chỉ cản Inspect theo runtime Production=${prod}, đăng ký không cần Turnstile`, async ({ page }) => {
    const state = await accountFixture(page);
    let externalChallenges = 0;
    await page.route('https://challenges.cloudflare.com/**', (route) => {
      externalChallenges++;
      return route.abort();
    });
    await page.route('**/api/browser-policy', (route) => route.fulfill({ json: { blockInspect: prod } }));
    await page.goto('/register');
    await fillRegistration(page);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const key = new KeyboardEvent('keydown', { key: 'F12', bubbles: true, cancelable: true });
          document.dispatchEvent(key);
          return key.defaultPrevented;
        }),
      )
      .toBe(prod);
    const menuBlocked = await page.evaluate(() => {
      const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      document.dispatchEvent(menu);
      return menu.defaultPrevented;
    });
    expect(menuBlocked).toBe(prod);
    await expect(page.getByLabel('Xác minh chống bot')).toHaveCount(0);
    await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
    await expect(page).toHaveURL(/\/waiting$/);
    expect(state.bodies).toHaveLength(1);
    expect(state.bodies[0]).not.toHaveProperty('turnstileToken');
    expect(externalChallenges).toBe(0);
  });
}

test('lỗi tải cờ Inspect không cản đăng ký', async ({ page }) => {
  const state = await accountFixture(page);
  await page.route('**/api/browser-policy', (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto('/register');
  await fillRegistration(page);
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page).toHaveURL(/\/waiting$/);
  expect(state.bodies).toHaveLength(1);
});
