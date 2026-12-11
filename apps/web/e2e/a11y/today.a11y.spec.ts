import { expect, test, type Locator, type Page } from '@playwright/test';
import { todayFixture } from '../todayFixture.js';
import { assertLayout } from './assertLayout.js';
import { assertAccessibility } from './assertAccessibility.js';

async function measureControl(locator: Locator) {
  return locator.evaluate((element) => ({
    width: element.getBoundingClientRect().width,
    height: element.getBoundingClientRect().height,
    font: parseFloat(getComputedStyle(element).fontSize),
  }));
}

async function assertMinFont(page: Page, selector: string, minPx: number) {
  const sizes = await page
    .locator(selector)
    .evaluateAll((elements) => elements.map((el) => parseFloat(getComputedStyle(el).fontSize)));
  expect(sizes.length, `${selector} phải hiện trên màn`).toBeGreaterThan(0);
  for (const size of sizes) {
    expect(size, `${selector} phải >= ${minPx}px`).toBeGreaterThanOrEqual(minPx);
  }
}

for (const theme of ['light', 'dark']) {
  for (const role of ['main', 'member'] as const) {
    test(`TC-876: Liều trong tuần không có lỗi serious/critical, cỡ chữ và vùng chạm đạt ở 360 px — ${role}/${theme}`, async ({
      page,
    }, testInfo) => {
      await todayFixture(page, role);
      await page.addInitScript((value) => localStorage.setItem('angia-theme', value), theme);
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Liều trong tuần', exact: true })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(
        role === 'main' ? 3 : 2,
      );
      await assertAccessibility(page, testInfo, 'before');
      await assertLayout(page);
      const buttons = page.getByRole('button', { name: 'Đã dùng', exact: true });
      for (const button of await buttons.all()) {
        const size = await measureControl(button);
        expect(size.width).toBeGreaterThanOrEqual(46);
        expect(size.height).toBeGreaterThanOrEqual(46);
        expect(size.font).toBeGreaterThanOrEqual(14);
      }
      await buttons.first().click();
      await expect(page.getByText('Đã dùng · Mẹ · 07:32', { exact: true })).toBeVisible();
      const undoSize = await measureControl(page.getByRole('button', { name: 'Hủy xác nhận' }));
      expect(undoSize.height).toBeGreaterThanOrEqual(46);
      expect(undoSize.font).toBeGreaterThanOrEqual(14);
      await assertAccessibility(page, testInfo, 'confirmed');
      await assertLayout(page);
    });
  }
}

for (const role of ['main', 'member'] as const) {
  test(`TC-978: Liều trong tuần ở Chữ lớn đạt token chữ/nút, không tràn 360 px và giữ cỡ trên 1280 px — ${role}`, async ({
    page,
  }, testInfo) => {
    await todayFixture(page, role);
    await page.addInitScript(() => {
      localStorage.setItem('angia-theme', 'light');
      localStorage.setItem('angia-large-text', 'true');
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Liều trong tuần', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
    await expect(page.getByText('Trống', { exact: true }).first()).toBeVisible();

    await assertMinFont(page, '.week-med-name', 20);
    await assertMinFont(page, '.week-slot-name', 20);
    await assertMinFont(page, '.week-day-num', 20);

    const overflowingDayTiles = await page.locator('.week-day-tile').evaluateAll((tiles) =>
      tiles
        .map((tile) => {
          const meta = tile.querySelector('.week-day-meta');
          if (!meta) return null;
          const tileRect = tile.getBoundingClientRect();
          const metaRect = meta.getBoundingClientRect();
          return metaRect.left < tileRect.left - 0.5 || metaRect.right > tileRect.right + 0.5
            ? { text: meta.textContent?.trim(), tileWidth: tileRect.width, metaWidth: metaRect.width }
            : null;
        })
        .filter(Boolean),
    );
    expect(overflowingDayTiles, 'Nhãn ngày trong ô lịch không được tràn viền ô ở Chữ lớn 360 px').toEqual([]);

    const buttons = page.getByRole('button', { name: 'Đã dùng', exact: true });
    for (const button of await buttons.all()) {
      const size = await measureControl(button);
      expect(size.height).toBeGreaterThanOrEqual(60);
      expect(size.font).toBeGreaterThanOrEqual(18);
    }

    await assertAccessibility(page, testInfo, 'large-before');
    await assertLayout(page);

    await buttons.first().click();
    await expect(page.getByText('Đã dùng · Mẹ · 07:32', { exact: true })).toBeVisible();
    const undoSize = await measureControl(page.getByRole('button', { name: 'Hủy xác nhận' }));
    expect(undoSize.height).toBeGreaterThanOrEqual(60);
    expect(undoSize.font).toBeGreaterThanOrEqual(18);
    await assertAccessibility(page, testInfo, 'large-confirmed');
    await assertLayout(page);

    const emptyDay = page.getByRole('button', { name: 'Thứ 6 ngày 13, không có liều', exact: true });
    await emptyDay.click();
    await expect(page.getByRole('region', { name: 'Ngày không có liều' })).toBeVisible();
    await assertAccessibility(page, testInfo, 'large-empty-day');
    await assertLayout(page);

    await page.getByRole('button', { name: 'Về hôm nay (Thứ 4, 11/11)' }).click();
    await expect(page.locator('.week-slot-name').first()).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 900 });
    await assertMinFont(page, '.week-day-num', 20);
    await assertMinFont(page, '.week-slot-name', 20);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
