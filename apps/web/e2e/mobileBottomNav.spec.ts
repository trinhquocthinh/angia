import { expect, test, type Page } from '@playwright/test';
import { householdStartFixture } from './householdStartFixture.js';
import { assertResponsiveNavLayout } from './mobileBottomNavHelpers.js';

const mobileMainLabels = ['Liều tuần', 'Hồ sơ', 'Chờ duyệt', 'Nhà'] as const;
const desktopMainLabels = ['Liều trong tuần', 'Hồ sơ gia đình', 'Giấy tờ chờ duyệt', 'Nhà của tôi'] as const;
const visibleNav = (page: Page) =>
  page.getByRole('navigation', { name: 'Điều hướng chính' }).filter({ visible: true });
const quickSearchBox = (page: Page) =>
  page.locator('.profile-topbar').getByRole('combobox', { name: 'Tìm hồ sơ thành viên' });
const quickSearchPanel = (page: Page) => page.getByRole('region', { name: 'Bảng đi nhanh và tìm kiếm' });

async function openQuickSearch(page: Page) {
  await quickSearchBox(page).click();
  const panel = quickSearchPanel(page);
  await expect(panel).toBeVisible();
  return panel;
}

async function expectMobileMainFlow(page: Page) {
  const [today, profiles, documents, household] = mobileMainLabels;
  const nav = visibleNav(page);
  await expect(nav.getByRole('link')).toHaveText([today, profiles, '', documents, household]);
  await expect(nav.locator('[aria-current="page"]')).toHaveText(today);
  await expect(page.getByRole('link', { name: 'ANGEN', exact: true })).toBeVisible();
  await nav.getByRole('link', { name: profiles, exact: true }).click();
  await expect(page).toHaveURL(/\?view=profiles$/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText(profiles);
  await nav.getByRole('link', { name: today, exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText(today);
  await nav.getByRole('link', { name: documents, exact: true }).click();
  await expect(nav.locator('[aria-current="page"]')).toHaveText(documents);
  await page.getByRole('link', { name: 'Chụp / chọn ảnh', exact: true }).click();
  await expect(page).toHaveURL(/\/upload$/);
  await page.getByRole('button', { name: 'Tôi đã hiểu', exact: true }).click();
  await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', '/upload');
  await nav.getByRole('link', { name: household, exact: true }).click();
  await expect(page).toHaveURL(/\/family\/home$/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText(household);
  await expect(page.getByRole('link', { name: 'ANGEN', exact: true })).toBeVisible();
}

async function expectDesktopMainFlow(page: Page) {
  const [today, profiles, documents, household] = desktopMainLabels;
  await expect(visibleNav(page)).toHaveCount(0);
  let panel = await openQuickSearch(page);
  for (const label of desktopMainLabels) {
    await expect(panel.getByRole('link', { name: new RegExp(label) })).toBeVisible();
  }
  await expect(panel.locator('[aria-current="page"]')).toContainText(today);
  await panel.getByRole('link', { name: new RegExp(profiles) }).click();
  await expect(page).toHaveURL(/\?view=profiles$/);
  panel = await openQuickSearch(page);
  await expect(panel.locator('[aria-current="page"]')).toContainText(profiles);
  await panel.getByRole('link', { name: new RegExp(today) }).click();
  await expect(page).toHaveURL(/\/$/);
  panel = await openQuickSearch(page);
  await expect(panel.locator('[aria-current="page"]')).toContainText(today);
  await panel.getByRole('link', { name: new RegExp(documents) }).click();
  await expect(page).toHaveURL(/\/review$/);
  await page.getByRole('link', { name: 'Chụp / chọn ảnh', exact: true }).click();
  await expect(page).toHaveURL(/\/upload$/);
  await page.getByRole('button', { name: 'Tôi đã hiểu', exact: true }).click();
  panel = await openQuickSearch(page);
  await expect(panel.locator('[aria-current="page"]')).toContainText(documents);
  await panel.getByRole('link', { name: new RegExp(household) }).click();
  await expect(page).toHaveURL(/\/family\/home$/);
  panel = await openQuickSearch(page);
  await expect(panel.locator('[aria-current="page"]')).toContainText(household);
}

for (const theme of ['light', 'dark']) {
  test.describe(`E30-S1-T1 — ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('angia-theme', value), theme);
    });

    test('main: bốn mục, chọn đúng hai màn ở / và vào được tải ảnh từ Giấy tờ', async ({ page }) => {
      const state = await householdStartFixture(page);
      state.family = true;
      await page.goto('/');
      const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
      await (desktop ? expectDesktopMainFlow(page) : expectMobileMainFlow(page));
    });

    for (const linked of [false, true]) {
      test(`member ${linked ? 'đã' : 'chưa'} liên kết: ba mục, không đọc hàng chờ`, async ({ page }) => {
        const state = await householdStartFixture(page);
        Object.assign(state, { family: true, role: 'member', linked });
        const queueReads: string[] = [];
        page.on('request', (request) => {
          if (/source-documents|review-queue/.test(request.url())) queueReads.push(request.url());
        });
        await page.goto('/');
        const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
        if (desktop) {
          await expect(visibleNav(page)).toHaveCount(0);
          await expect(quickSearchBox(page)).toHaveCount(0);
          expect(queueReads).toEqual([]);
          return;
        }
        const nav = visibleNav(page);
        await expect(nav.getByRole('link')).toHaveText(['Liều tuần', 'Hồ sơ của tôi', 'Nhà']);
        await nav.getByRole('link', { name: 'Hồ sơ của tôi', exact: true }).click();
        await expect(page).toHaveURL(/\/my-profile$/);
        await expect(nav.locator('[aria-current="page"]')).toHaveText('Hồ sơ của tôi');
        await expect(nav.getByRole('link', { name: /Giấy tờ/ })).toHaveCount(0);
        expect(queueReads).toEqual([]);
      });
    }

    test('chưa có nhà và trang quản trị không có điều hướng gia đình', async ({ page }) => {
      const state = await householdStartFixture(page);
      await page.goto('/waiting');
      await expect(page.getByText('Tạo nhà mới', { exact: true })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toHaveCount(0);
      Object.assign(state, { family: true, admin: true });
      await page.goto('/admin');
      await expect(
        page.getByRole('button', { name: 'Tài khoản', exact: true }).filter({ visible: true }),
      ).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toHaveCount(0);
    });
  });
}

for (const width of [360, 768, 1024, 1440]) {
  test(`E30-S1-T1: ${width}px, chữ 200% không tràn hoặc che footer`, async ({ page }) => {
    const state = await householdStartFixture(page);
    state.family = true;
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    if (width >= 1024) {
      await expect(visibleNav(page)).toHaveCount(0);
      await expect(page.locator('.profile-topbar').getByRole('navigation')).toHaveCount(0);
      await expect(quickSearchBox(page)).toBeVisible();
      const panel = await openQuickSearch(page);
      await expect(panel.locator('.quick-search-card')).toHaveCount(4);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      await page.evaluate(() => document.fonts.ready);
      for (const card of await panel.locator('.quick-search-card').all()) {
        const box = (await card.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(48);
        expect(box.height).toBeGreaterThanOrEqual(48);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      return;
    }
    const nav = visibleNav(page);
    await expect(nav.getByRole('link')).toHaveCount(5);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.evaluate(() => document.fonts.ready);
    await assertResponsiveNavLayout(page, nav, {
      viewportWidth: width,
      expectedLinkCount: 5,
      minFontPx: 28,
    });
  });
}

for (const role of ['main', 'member'] as const) {
  const expectedLinkCount = role === 'main' ? 5 : 3;

  test(`TC-876 / TC-978 / SPEC-080: thanh điều hướng ${role} ở 360px Chuẩn, Chữ lớn và 200% không tràn nhãn`, async ({
    page,
  }) => {
    const state = await householdStartFixture(page);
    Object.assign(state, { family: true, role, linked: role === 'member' });
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const nav = visibleNav(page);
    await assertResponsiveNavLayout(page, nav, { viewportWidth: 360, expectedLinkCount, minFontPx: 14 });

    await page.addInitScript(() => localStorage.setItem('angia-large-text', 'true'));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
    await page.evaluate(() => document.fonts.ready);
    await assertResponsiveNavLayout(page, nav, { viewportWidth: 360, expectedLinkCount, minFontPx: 16 });

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.evaluate(() => document.fonts.ready);
    await assertResponsiveNavLayout(page, nav, { viewportWidth: 360, expectedLinkCount, minFontPx: 28 });
  });

  test(`TC-876 / TC-978 / SPEC-080: rail trái 768px của ${role} ở Chữ lớn và 200% không tràn hay đè mục`, async ({
    page,
  }) => {
    const state = await householdStartFixture(page);
    Object.assign(state, { family: true, role, linked: role === 'member' });
    await page.addInitScript(() => localStorage.setItem('angia-large-text', 'true'));
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
    await page.evaluate(() => document.fonts.ready);
    const nav = visibleNav(page);
    await assertResponsiveNavLayout(page, nav, {
      viewportWidth: 768,
      expectedLinkCount,
      minFontPx: 16,
      checkFooter: false,
    });

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.evaluate(() => document.fonts.ready);
    await assertResponsiveNavLayout(page, nav, {
      viewportWidth: 768,
      expectedLinkCount,
      minFontPx: 28,
      checkFooter: false,
    });
  });
}
