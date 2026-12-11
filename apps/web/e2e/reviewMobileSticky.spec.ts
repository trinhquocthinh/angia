import { expect, test } from '@playwright/test';
import { reviewFixture, REVIEW_ID } from './reviewFixture.js';

function addExtraPrescriptionItems(state: Awaited<ReturnType<typeof reviewFixture>>) {
  const first = state.extraction.items[0]!;
  state.extraction.items = [
    first,
    { ...first, name: 'Metformin 500mg', slots: ['morning', 'evening'] },
    { ...first, name: 'Atorvastatin 10mg', slots: ['evening'] },
    { ...first, name: 'Vitamin D3 1000IU', slots: ['noon'] },
  ];
}

test('SPEC-013/BR-041 — Mobile 360px ghim dính 2 nấc giữ góc xoay, toàn màn hình và không tràn', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'chromium-desktop', 'Chỉ chạy trên project di động');
  const state = await reviewFixture(page);
  addExtraPrescriptionItems(state);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/review/${REVIEW_ID}`);

  const panel = page.getByRole('region', { name: 'Hình chụp giấy tờ' });
  const img = page.getByRole('img', { name: 'Hình chụp giấy tờ đang kiểm tra' });
  await expect(panel).toHaveAttribute('data-mobile-sticky', 'true');
  await expect(panel).toHaveAttribute('data-mobile-stage', 'expanded');
  await expect(img).toBeVisible();

  await page.getByRole('button', { name: 'Xoay ảnh', exact: true }).click();
  await expect(img).toHaveAttribute('style', /rotate\(90deg\)/);

  await page.evaluate(() => window.scrollTo(0, 320));
  const topbarBottom = await page
    .locator('header:visible')
    .first()
    .evaluate((el) => el.getBoundingClientRect().bottom);
  expect(topbarBottom).toBeGreaterThanOrEqual(48);
  const expandedBox = (await panel.boundingBox())!;
  expect(expandedBox.y).toBeGreaterThanOrEqual(topbarBottom - 2);
  expect(expandedBox.y).toBeLessThanOrEqual(topbarBottom + 16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  await panel.getByRole('button', { name: 'Thu gọn' }).click();
  await expect(panel).toHaveAttribute('data-mobile-stage', 'collapsed');
  await page.evaluate(() => window.scrollTo(0, 480));
  const collapsedBox = (await panel.boundingBox())!;
  expect(collapsedBox.height).toBeLessThanOrEqual(110);
  expect(collapsedBox.y).toBeGreaterThanOrEqual(topbarBottom - 2);
  expect(collapsedBox.y).toBeLessThanOrEqual(topbarBottom + 16);

  const expandStageBtn = panel.getByRole('button', { name: 'Mở ảnh' });
  const fullscreenBtn = panel.getByRole('button', { name: 'Xem toàn màn hình' });
  await expect(expandStageBtn).toHaveAttribute('aria-expanded', 'false');
  await expect(fullscreenBtn).toBeVisible();

  await fullscreenBtn.click();
  const dialog = page.getByRole('dialog', { name: 'Hình chụp giấy tờ' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Đóng xem toàn màn hình' }).click();
  await expect(dialog).toHaveCount(0);

  await expandStageBtn.click();
  await expect(panel).toHaveAttribute('data-mobile-stage', 'expanded');
  await expect(img).toBeVisible();
  const style = (await img.getAttribute('style')) ?? '';
  expect(style).toContain('rotate(90deg)');
  expect(style).not.toContain('NaN');
});

test('SPEC-013 — Mobile 360px Chữ lớn không tràn ngang ở cả 2 nấc và giữ nấc thu gọn khi AI đọc xong', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'chromium-desktop', 'Chỉ chạy trên project di động');
  const state = await reviewFixture(page);
  addExtraPrescriptionItems(state);
  state.document.status = 'extracting';
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem('angia-theme', 'light');
    localStorage.setItem('angia-large-text', 'true');
  });
  await page.goto(`/review/${REVIEW_ID}`);

  const panel = page.getByRole('region', { name: 'Hình chụp giấy tờ' });
  await expect(panel).toHaveAttribute('data-mobile-stage', 'expanded');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  await panel.getByRole('button', { name: 'Thu gọn' }).click();
  await expect(panel).toHaveAttribute('data-mobile-stage', 'collapsed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  state.document.status = 'pending_review';
  await expect(page.getByLabel('Nơi khám', { exact: true })).toHaveValue('Cơ sở khám mẫu', {
    timeout: 10_000,
  });
  await expect(panel).toHaveAttribute('data-mobile-stage', 'collapsed');
});

test('BR-041 — chứng từ đã xóa ảnh không ghim dính và không hiện nút 2 nấc trên Mobile', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'chromium-desktop', 'Chỉ chạy trên project di động');
  const state = await reviewFixture(page);
  state.document.hasImage = false;
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/review/${REVIEW_ID}`);

  const panel = page.getByRole('region', { name: 'Hình chụp giấy tờ' });
  await expect(panel).toHaveAttribute('data-mobile-sticky', 'false');
  await expect(panel).toContainText('Ảnh đã được xóa để bảo vệ riêng tư');
  await expect(panel.getByRole('button', { name: 'Thu gọn' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Mở ảnh' })).toHaveCount(0);
  const position = await panel.evaluate((el) => getComputedStyle(el).position);
  expect(position).toBe('static');
});

test('SPEC-013 — Desktop 1280px ẩn nút 2 nấc Mobile và giữ nguyên bố cục 2 cột E30-S2-T3', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium-desktop', 'Chỉ chạy trên project desktop');
  await reviewFixture(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/review/${REVIEW_ID}`);

  const panel = page.getByRole('region', { name: 'Hình chụp giấy tờ' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Thu gọn' })).toBeHidden();
  await expect(panel.getByRole('button', { name: 'Mở ảnh' })).toBeHidden();
  const panelBox = (await panel.boundingBox())!;
  const formBox = (await page.getByLabel('Nơi khám', { exact: true }).boundingBox())!;
  expect(formBox.x).toBeGreaterThan(panelBox.x + panelBox.width - 4);
});
