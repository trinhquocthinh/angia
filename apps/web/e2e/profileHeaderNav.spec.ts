import { expect, test, type Page } from '@playwright/test';
import { householdStartFixture } from './householdStartFixture.js';
import { REMINDER_PROFILE_ID, reminderUiSeed } from './reminderUiSeed.js';

const PROFILE_ID = REMINDER_PROFILE_ID;

async function setupProfileHeaderFixture(page: Page, birthYear: number | null = 1965) {
  const household = await householdStartFixture(page);
  household.family = true;
  const seed = reminderUiSeed();
  const profile = { ...seed.profile, familyId: 'family', birthYear, hasLinkedAccount: false };
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/health-profiles') return route.fulfill({ json: [profile] });
    if (path.endsWith('/medication-courses/current') || path.endsWith('/medication-courses/stoppable'))
      return route.fulfill({ json: { today: '2026-11-26', courses: [] } });
    if (path.endsWith('/reminders')) return route.fulfill({ json: [] });
    if (path.endsWith('/prescriptions')) return route.fulfill({ json: [] });
    if (path.endsWith('/timeline')) return route.fulfill({ json: { items: [], nextCursor: null } });
    if (path.endsWith('/pain-issues')) return route.fulfill({ json: { issues: [] } });
    if (path.endsWith('/measurements/series'))
      return route.fulfill({ json: { points: [], periods: [], weeks: [] } });
    if (path.endsWith('/measurements')) return route.fulfill({ json: { items: [], nextCursor: null } });
    if (path.endsWith('/adherence-periods'))
      return route.fulfill({ json: { today: '2026-11-26', periods: [] } });
    if (path.endsWith('/document-entries')) return route.fulfill({ json: { items: [], nextCursor: null } });
    if (path.endsWith('/guardians'))
      return route.fulfill({
        json: {
          mode: 'managed',
          guardians: [{ accountId: 'account', displayName: 'Lan', isMe: true }],
          candidates: [{ accountId: 'account', displayName: 'Lan', isMe: true }],
        },
      });
    return route.fallback();
  });
  return profile;
}

test('SPEC-081: bấm tên hồ sơ trên ProfileHealthHeader vào thẳng /profiles/:id/health, hiện chỉ số gộp và nút Xóa hồ sơ trong Sửa hồ sơ', async ({
  page,
}) => {
  await setupProfileHeaderFixture(page, 1965);
  await page.goto(`/profiles/${PROFILE_ID}/medications`);
  const headingLink = page.getByRole('heading', { level: 1 }).getByRole('link', { name: 'Mẹ Ngọc Lan' });
  await expect(headingLink).toBeVisible();
  await expect(page.getByText('Chiều cao:', { exact: false })).toBeVisible();
  await expect(page.getByText('Huyết áp:', { exact: false })).toBeVisible();
  await headingLink.click();
  await expect(page).toHaveURL(new RegExp(`/profiles/${PROFILE_ID}/health$`));

  await page.getByRole('button', { name: 'Sửa hồ sơ', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa hồ sơ' });
  await expect(dialog.getByText('Quản lý hồ sơ', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Xóa hồ sơ…', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Xóa hồ sơ' })).toBeVisible();
  await page
    .getByRole('dialog', { name: 'Xóa hồ sơ' })
    .getByRole('button', { name: 'Hủy', exact: true })
    .click();
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();

  await page.goto(`/profiles/${PROFILE_ID}/documents`);
  await expect(page.getByRole('searchbox')).toBeVisible();
});

test('SPEC-081: trang Lịch sử đơn thuốc (/profiles/:id/prescriptions) active đúng tab Thuốc', async ({
  page,
}) => {
  await setupProfileHeaderFixture(page, 1965);
  await page.goto(`/profiles/${PROFILE_ID}/prescriptions`);
  const nav = page.getByRole('navigation', { name: 'Các mục hồ sơ' });
  await expect(nav.getByRole('link', { name: 'Thuốc', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Giấy tờ', exact: true })).not.toHaveAttribute(
    'aria-current',
    'page',
  );
});

for (const large of [false, true]) {
  test(`SPEC-081: nút menu phụ đổi nhãn theo tab phụ đang mở ở 360px (${large ? 'Chữ lớn' : 'Chuẩn'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript((value) => localStorage.setItem('angia-large-text', String(value)), large);
    await setupProfileHeaderFixture(page, 2020);
    const tabs = [
      ['/timeline', 'Dòng thời gian'],
      ['/pain', 'Đau nhức'],
      ['/guardians', 'Người giám hộ'],
    ] as const;
    for (const [suffix, label] of tabs) {
      await page.goto(`/profiles/${PROFILE_ID}${suffix}`);
      const summary = page.locator('nav[aria-label="Các mục hồ sơ"] details > summary');
      await expect(summary).toHaveText(label);
      await expect(summary).toHaveAttribute('data-active', 'true');
      const box = (await summary.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360.5);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });

  test(`SPEC-081: nút đầu hồ sơ tại /medications ở 360px không cắt ẩn (${large ? 'Chữ lớn' : 'Chuẩn'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript((value) => localStorage.setItem('angia-large-text', String(value)), large);
    await setupProfileHeaderFixture(page, 1965);
    await page.goto(`/profiles/${PROFILE_ID}/medications`);
    await expect(page.getByRole('heading', { name: 'Lời nhắc hôm nay', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const headerCard = page.locator('main section.profile-bento-card').first();
    const controls = headerCard.locator('a, button');
    const count = await controls.count();
    expect(count).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < count; i += 1) {
      const box = (await controls.nth(i).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360.5);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });
}
