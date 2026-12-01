import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 800 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
] as const;

async function checkImagesAndOverflow(page: Page) {
  const result = await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll('img'));
    for (const img of imgs) {
      img.scrollIntoView({ behavior: 'instant' });
      if (!img.complete) {
        await new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        });
      }
    }
    const broken = imgs
      .filter((img) => getComputedStyle(img).display !== 'none' && img.naturalWidth === 0)
      .map((img) => img.getAttribute('src'));
    const header = document.querySelector<HTMLElement>('.intro-header');
    const headerRect = header?.getBoundingClientRect();
    const headerOverflow =
      header && headerRect
        ? header.scrollWidth > header.clientWidth + 1 ||
          Array.from(header.children).some((child) => {
            const rect = child.getBoundingClientRect();
            return rect.width > 0 && (rect.right > headerRect.right + 1 || rect.left < headerRect.left - 1);
          })
        : false;
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      headerOverflow,
      broken,
    };
  });
  expect(result.broken).toEqual([]);
  expect(result.overflow).toBe(false);
  expect(result.headerOverflow).toBe(false);
}

async function assertAxeClean(page: Page) {
  const report = await new AxeBuilder({ page }).analyze();
  expect(report.violations).toEqual([]);
}

test.describe('Trang công khai /gioi-thieu — responsive, dark mode, chữ lớn và axe WCAG AA', () => {
  test('không tràn ngang, tải đủ ảnh và đạt 0 lỗi axe ở cả nền sáng và nền tối', async ({ page }) => {
    await page.goto('/gioi-thieu');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Mẹ uống thuốc chưa? Mở sổ là biết.' }),
    ).toBeVisible();

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await checkImagesAndOverflow(page);
    }

    await assertAxeClean(page);

    const themeButton = page.locator('#toggle-theme');
    await themeButton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('angia-theme'))).toBe('dark');
    await assertAxeClean(page);

    await page.setViewportSize({ width: 360, height: 800 });
    await checkImagesAndOverflow(page);
  });

  test('bật Chữ lớn, phóng chữ 200%, chuyển chế độ ảnh và điều hướng 301 chuẩn hóa URL', async ({ page }) => {
    await page.goto('/gioi-thieu');
    const textButton = page.locator('#toggle-text-size');
    await textButton.click();
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
    expect(await page.evaluate(() => localStorage.getItem('angia-large-text'))).toBe('true');

    await page.setViewportSize({ width: 360, height: 800 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.locator('[data-shot-view="mobile"]').click();
    await expect(page.locator('img[data-mobile-src]').first()).toHaveAttribute('src', /-mobile\.png$/);
    await page.locator('[data-shot-view="desktop"]').click();
    await expect(page.locator('img[data-desktop-src]').first()).toHaveAttribute('src', /-desktop\.png$/);

    for (const legacyUrl of ['/gioi-thieu/', '/gioi-thieu.html']) {
      const response = await page.request.get(legacyUrl, { maxRedirects: 0 });
      expect(response.status()).toBe(301);
      expect(response.headers()['location']).toBe('/gioi-thieu');
    }
  });
});
