import { expect, test } from '@playwright/test';
import { ADULT_PROFILE_ID, MINOR_PROFILE_ID, profileGuardiansFixture } from './profileGuardiansFixture.js';

test('SPEC-081 — vào thẳng tab Sức khỏe/Thuốc theo tuổi, không còn màn trung gian Mục lục sức khỏe', async ({
  page,
}) => {
  await profileGuardiansFixture(page);
  await page.goto(`/profiles/${ADULT_PROFILE_ID}`);
  await expect(page).toHaveURL(new RegExp(`/profiles/${ADULT_PROFILE_ID}/health$`));
  const adultNav = page.getByRole('navigation', { name: 'Các mục hồ sơ', exact: true });
  await expect(adultNav.getByRole('link', { name: 'Sức khỏe', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(adultNav.getByRole('link', { name: 'Người giám hộ' })).toHaveCount(0);

  await page.goto(`/profiles/${MINOR_PROFILE_ID}`);
  await expect(page).toHaveURL(new RegExp(`/profiles/${MINOR_PROFILE_ID}/medications$`));
  const minorNav = page.getByRole('navigation', { name: 'Các mục hồ sơ', exact: true });
  await expect(minorNav.getByRole('link', { name: 'Sức khỏe', exact: true })).toHaveCount(0);
  await minorNav.locator('details > summary').click();
  await minorNav.getByRole('link', { name: 'Người giám hộ' }).click();
  await expect(page.getByRole('heading', { name: 'Người giám hộ', exact: true })).toBeVisible();
});

test('SPEC-081 — danh sách hồ sơ tại /profiles và trang chi tiết không tràn ngang ở hai nền và hai cỡ chữ', async ({
  page,
}) => {
  await profileGuardiansFixture(page);
  for (const theme of ['light', 'dark']) {
    for (const large of [false, true]) {
      await page.addInitScript(
        ({ theme, large }) => {
          localStorage.setItem('angia-theme', theme);
          localStorage.setItem('angia-large-text', String(large));
        },
        { theme, large },
      );
      await page.goto('/profiles');
      await expect(page.getByRole('heading', { name: 'Hồ sơ gia đình', exact: true })).toBeVisible();
      await page
        .getByRole('region', { name: 'Danh sách hồ sơ' })
        .getByRole('article')
        .first()
        .getByRole('link')
        .first()
        .click();
      await expect(page.getByRole('navigation', { name: 'Các mục hồ sơ', exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
});
