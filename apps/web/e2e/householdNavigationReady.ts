import { expect, type Page } from '@playwright/test';

// Điều hướng gia đình đã sẵn sàng: Chủ hộ desktop có ô tìm kiếm đi nhanh, di động có mục Nhà ở thanh đáy,
// thành viên trên desktop vào Nhà qua menu tài khoản.
export async function expectHouseholdNavigation(page: Page) {
  const direct = page
    .getByRole('combobox', { name: 'Tìm hồ sơ thành viên', exact: true })
    .or(page.getByRole('link', { name: 'Nhà', exact: true }))
    .filter({ visible: true });
  await expect(
    page.getByRole('button', { name: 'Tài khoản', exact: true }).filter({ visible: true }),
  ).toBeVisible();
  if ((await direct.count()) > 0) return expect(direct.first()).toBeVisible();
  await page.getByRole('button', { name: 'Tài khoản', exact: true }).filter({ visible: true }).click();
  const menu = page.getByRole('dialog', { name: 'Tài khoản', exact: true });
  await expect(menu.getByRole('link', { name: 'Nhà của tôi', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
}
