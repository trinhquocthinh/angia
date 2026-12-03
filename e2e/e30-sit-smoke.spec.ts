import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertAccessibility } from '../apps/web/e2e/a11y/assertAccessibility.js';
import { assertLayout } from '../apps/web/e2e/a11y/assertLayout.js';

const id = '00000000-0000-4000-8000-000000000000';
const publicRoutes = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password#token=v1.sit_smoke_synthetic',
  '/verify-email#token=v1.sit_smoke_synthetic',
  '/consent-invite',
  '/link-invite',
  '/waiting',
];
// Đối chiếu apps/web/e2e/a11y/routes.ts; bỏ spike, đổi mật khẩu kiểm riêng bên dưới.
const protectedRoutes = [
  '/',
  '/my-profile',
  '/notifications',
  '/upload',
  '/account/',
  '/account/legal-update',
  '/account/local-password',
  '/family/home',
  '/family/invite',
  '/profiles/new',
  '/review/',
  `/review/${id}`,
  '/admin',
  `/profiles/${id}`,
  ...[
    'documents',
    'guardians',
    'manual',
    'medications',
    'lab-results',
    'pain',
    'reminders',
    'revisits',
    'summary',
    'timeline',
    'prescriptions/',
    `pain/${id}`,
    `prescriptions/${id}`,
  ].map((section) => `/profiles/${id}/${section}`),
  `/reminders/${id}`,
  `/revisit-reminders/${id}`,
  `/my-profile/pain/${id}`,
  '/link-invite#token=v1.sit_smoke_synthetic',
];

test.skip(
  process.env.E2E_STORAGE_STATE !== undefined,
  'Smoke không đăng nhập: phải bỏ E2E_STORAGE_STATE khỏi môi trường và .env.e2e.',
);
test.use({
  browserName: 'chromium',
  viewport: { width: 360, height: 800 },
  serviceWorkers: 'block',
  storageState: { cookies: [], origins: [] },
});

test.beforeEach(async ({ context }) => {
  await context.route('**/*', async (route) => {
    // verify-email có thể tự POST: chặn ghi, vẫn cho phép kiểm màn báo lỗi.
    if (route.request().method() !== 'GET') {
      await route.abort('blockedbyclient');
      return;
    }
    await route.continue();
  });
});

async function expectScreen(page: Page) {
  await expect(page.locator('h1:visible, h2:visible, main:visible').first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText(
    /ChunkLoadError|Loading chunk .+ failed|Failed to fetch dynamically imported module|Importing a module script failed|Unable to preload CSS|lỗi tải chunk/i,
  );
  await page.evaluate(() => document.fonts.ready);
}

for (const path of publicRoutes) {
  test(`TC-862 (công khai): ${path} có màn hợp lệ, không lỗi JavaScript`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const response = await page.goto(path);
    expect(response?.ok(), 'GET trang công khai thành công').toBe(true);
    if (path === '/link-invite' || path === '/waiting') await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    await expectScreen(page);
    expect(errors, 'Không có pageerror').toEqual([]);
  });
}

for (const path of protectedRoutes) {
  test(`TC-862 (bảo vệ): ${path} không phiên về đăng nhập, không trắng trang`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
    await expectScreen(page);
  });
}

test('TC-862 (bảo vệ): đổi mật khẩu không token giữ màn mời đăng nhập lại', async ({ page }) => {
  // Ngoại lệ hiện hành đã được ghi trong e26-account-smoke.spec.ts.
  await page.goto('/account/change-password');
  await expect(page).toHaveURL(/\/account\/change-password$/);
  await expect(page.getByText('Vui lòng đăng nhập lại.', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true })).toHaveAttribute('href', '/login');
  await expectScreen(page);
});

async function observeInitialTheme(page: Page, initialTheme?: 'system') {
  await page.addInitScript((saved) => {
    localStorage.clear();
    if (saved) localStorage.setItem('angia-theme', saved);
    const samples: { theme: string; mounted: boolean }[] = [];
    Object.assign(window, { __e30ThemeSamples: samples });
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.target !== document.documentElement || record.attributeName !== 'data-theme') continue;
        const theme = document.documentElement.dataset.theme;
        if (theme)
          samples.push({ theme, mounted: Boolean(document.getElementById('root')?.hasChildNodes()) });
      }
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        Object.assign(window, { __e30ThemeAtDomReady: document.documentElement.dataset.theme });
        observer.disconnect();
      },
      { once: true },
    );
  }, initialTheme);
}

test('TC-856: lần đầu chưa lưu tùy chọn mặc định Sáng trước React mount dù máy nền tối', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await observeInitialTheme(page);
  await page.goto('/login');
  await expectScreen(page);
  const captured = await page.evaluate(() => {
    const state = window as typeof window & {
      __e30ThemeSamples: { theme: string; mounted: boolean }[];
      __e30ThemeAtDomReady: string;
    };
    return { samples: state.__e30ThemeSamples, ready: state.__e30ThemeAtDomReady };
  });
  expect(captured.samples[0]).toEqual({ theme: 'light', mounted: false });
  expect(captured.samples.every((sample) => sample.theme === 'light')).toBe(true);
  expect(captured.ready).toBe('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

for (const colorScheme of ['dark', 'light'] as const) {
  test(`TC-856: chọn Theo máy (${colorScheme}), đặt nền trước React mount, không nháy`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await observeInitialTheme(page, 'system');
    await page.goto('/login');
    await expectScreen(page);
    const captured = await page.evaluate(() => {
      const state = window as typeof window & {
        __e30ThemeSamples: { theme: string; mounted: boolean }[];
        __e30ThemeAtDomReady: string;
      };
      return { samples: state.__e30ThemeSamples, ready: state.__e30ThemeAtDomReady };
    });
    expect(captured.samples[0]).toEqual({ theme: colorScheme, mounted: false });
    expect(captured.samples.every((sample) => sample.theme === colorScheme)).toBe(true);
    expect(captured.ready).toBe(colorScheme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
  });
}

test('TC-857: lựa chọn Sáng được giữ sau reload dù hệ thống tối', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/login');
  await expectScreen(page);
  await page.evaluate(() => localStorage.setItem('angia-theme', 'light'));
  await page.reload();
  await expectScreen(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('angia-theme'))).toBe('light');
});

for (const path of publicRoutes) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`TC-876 (công khai): ${path}, nền ${colorScheme}, axe và bố cục 360 px`, async ({ page }) => {
      await page.addInitScript((scheme) => localStorage.setItem('angia-theme', scheme), colorScheme);
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expectScreen(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      await expect(page.locator('html')).toHaveAttribute('data-text-size', 'standard');
      await assertAccessibility(page, test.info(), colorScheme);
      await assertLayout(page);
      const smallButtons = await page
        .locator('button:visible, [role="button"]:visible')
        .evaluateAll((buttons) =>
          buttons
            .filter((button) => {
              const box = button.getBoundingClientRect();
              return box.width < 46 || box.height < 46;
            })
            .map((button) => button.outerHTML),
        );
      expect.soft(smallButtons, 'Mọi nút có vùng chạm ít nhất 46 px').toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
    });
  }
}

test('TC-861 (bổ trợ): HTML không immutable, ghi nhận cache asset JavaScript', async ({ page, request }) => {
  const response = await request.get('/');
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('text/html');
  expect(response.headers()['cache-control'] ?? '').not.toMatch(/immutable/i);
  const assets = new Map<string, string>();
  page.on('response', (asset) => {
    if (/\/assets\/[^/?]+\.js$/.test(new URL(asset.url()).pathname)) {
      assets.set(asset.url(), asset.headers()['cache-control'] ?? '');
    }
  });
  await page.goto('/login');
  await expectScreen(page);
  expect(assets.size, 'Trang đăng nhập tải asset JavaScript').toBeGreaterThan(0);
  for (const [url, cache] of assets) {
    test.info().annotations.push({
      type: /immutable/i.test(cache) ? 'asset-cache' : 'asset-cache-warning',
      description: `${new URL(url).pathname}: ${cache || 'Thiếu cache-control'}${/immutable/i.test(cache) ? '' : ' — chưa xác nhận immutable'}`,
    });
  }
});
