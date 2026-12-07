import { expect, test, type Page } from '@playwright/test';
import { forbiddenWords } from '@angia/contracts';
import { attachOnboardingTourRoutes, createOnboardingTourState } from './onboardingTourFixture.js';

const BR041_SENTENCE = 'Đã tải lên thì không che lại được — che sai thì xóa chứng từ và tải lại.';
const EXTRA_FORBIDDEN_WORDS = [
  'xấu',
  'bất thường',
  'bình thường',
  'ổn định',
  'chẩn đoán',
  'khuyến nghị',
  'tư vấn y khoa',
  'tư vấn điều trị',
  'cần chú ý',
  'báo động',
  'sốt cao',
  'ngừa bệnh',
] as const;
const ALL_FORBIDDEN_WORDS: readonly string[] = [...new Set([...forbiddenWords, ...EXTRA_FORBIDDEN_WORDS])];

async function expectBoundaryAndNoForbiddenWords(page: Page) {
  await expect(
    page.getByRole('heading', { name: 'Nguyên tắc riêng tư & ranh giới y khoa', exact: true }),
  ).toBeVisible();
  const mainText = (await page.locator('.help-page').innerText()).normalize('NFC').toLowerCase();
  const matched = ALL_FORBIDDEN_WORDS.filter((word) =>
    mainText.includes(word.normalize('NFC').toLowerCase()),
  );
  expect(matched).toEqual([]);
}

async function expectAllVisibleImagesLoaded(page: Page) {
  const images = page.locator('.help-shot-img');
  const count = await images.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const img = images.nth(i);
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
  }
}

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function expectOwnerRoleContent(page: Page) {
  await expect(page.getByText(BR041_SENTENCE, { exact: true })).toBeVisible();
  await expect(page.locator('.help-section')).toHaveCount(5);
  await expect(page.locator('#buoc-2-ho-so .help-highlight-item')).toHaveCount(12);
  await expect(page.locator('#buoc-3-giay-to')).toContainText('Nắn giấy');
  await expect(page.locator('#buoc-3-giay-to')).toContainText('Gợi ý vùng che');
  await expect(page.locator('#buoc-4-nha')).toContainText('Trao quyền Chủ hộ');
  await expect(page.locator('#buoc-4-nha')).toContainText('Xoá nhà');
  await expectBoundaryAndNoForbiddenWords(page);
}

async function expectCoManagerAndMemberTabs(page: Page) {
  await page.getByRole('tab', { name: 'Đồng quản lý', exact: true }).click();
  await expect(page).toHaveURL(/\/help\?role=co_manager$/);
  await expect(page.locator('.help-section')).toHaveCount(5);
  await expect(page.getByText(BR041_SENTENCE, { exact: true })).toBeVisible();
  await expect(page.locator('#buoc-4-nha')).toContainText('Đặt lại mật khẩu');
  await expect(page.locator('#buoc-4-nha')).toContainText('Gỡ khỏi nhà');
  await expect(page.locator('#buoc-4-nha')).not.toContainText(/trao quyền chủ hộ|xoá nhà|xóa nhà/i);
  await expectBoundaryAndNoForbiddenWords(page);

  await page.getByRole('tab', { name: 'Thành viên', exact: true }).click();
  await expect(page).toHaveURL(/\/help\?role=member$/);
  await expect(page.locator('.help-section')).toHaveCount(3);
  await expect(page.locator('#member-profile')).toBeVisible();
  await expect(page.locator('#member-profile')).toContainText('Đau nhức (tự ghi được)');
  await expect(page.locator('#member-account')).toContainText('Quản lý liên kết hồ sơ');
  await expect(page.locator('#member-account')).toContainText('Rút đồng thuận');
  await expect(page.locator('#member-account')).toContainText('Gỡ liên kết');
  await expect(page.locator('#member-account')).toContainText('Rời nhà');
  await expectBoundaryAndNoForbiddenWords(page);
  await expectAllVisibleImagesLoaded(page);
}

test('TC-866: mở /help từ ProfileFooter và /account, đổi 3 vai trò, mục lục và ảnh Máy tính/Điện thoại tải đủ', async ({
  page,
}) => {
  const state = createOnboardingTourState({
    onboardingCompletedAt: '2026-11-20T10:00:00.000Z',
    profiles: [{ id: '11111111-1111-4111-8111-111111111111', displayName: 'Mẹ', birthYear: 1956 }],
  });
  await attachOnboardingTourRoutes(page, state);

  await page.goto('/?view=profiles');
  const footerLink = page.locator('footer a[href="/help"]');
  await expect(footerLink).toContainText('Hướng dẫn sử dụng');
  const footerLinkBox = await footerLink.boundingBox();
  expect(footerLinkBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  await footerLink.click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole('heading', { name: 'Hướng dẫn sử dụng', exact: true })).toBeVisible();

  await expectOwnerRoleContent(page);

  const toc = page.getByRole('navigation', { name: 'Mục lục hướng dẫn', exact: true });
  const docsTocLink = toc.getByRole('link', { name: /Chụp & tải ảnh giấy tờ/ });
  await docsTocLink.click();
  await expect(docsTocLink).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('#buoc-3-giay-to')).toBeInViewport();

  await page.getByRole('button', { name: 'Máy tính', exact: true }).first().click();
  const desktopBtnBox = await page
    .getByRole('button', { name: 'Máy tính', exact: true })
    .first()
    .boundingBox();
  expect(desktopBtnBox?.height ?? 0).toBeGreaterThanOrEqual(46);
  await expect(page.getByText('Theo dõi lịch thuốc cả tuần', { exact: true })).toBeVisible();
  await expectAllVisibleImagesLoaded(page);
  await page.getByRole('button', { name: 'Điện thoại', exact: true }).first().click();
  await expectAllVisibleImagesLoaded(page);

  await expectCoManagerAndMemberTabs(page);

  await page.goto('/account');
  const accountHelpLink = page.getByRole('link', { name: 'Mở trang Hướng dẫn', exact: true });
  await expect(accountHelpLink).toHaveAttribute('href', '/help');
  await accountHelpLink.click();
  await expect(page).toHaveURL(/\/help$/);
});

test('TC-866: nút Xem lại hướng dẫn nhanh mở /?tour=1 và bật tour popover', async ({ page }) => {
  const state = createOnboardingTourState({
    onboardingCompletedAt: '2026-11-20T10:00:00.000Z',
  });
  await attachOnboardingTourRoutes(page, state);

  await page.goto('/help');
  const replayLink = page.getByRole('link', { name: 'Xem lại hướng dẫn nhanh', exact: true });
  await expect(replayLink).toHaveAttribute('href', '/?tour=1');
  await replayLink.click();

  await expect(page).toHaveURL(/\/\?tour=1$/);
  await expect(page.locator('.angia-tour-popover')).toBeVisible();
  expect(state.completions).toEqual([]);
});

test('TC-866: tài khoản chưa có nhà vào /help không bị chuyển về /waiting và ẩn nút tour', async ({
  page,
}) => {
  const state = createOnboardingTourState({
    family: false,
    onboardingCompletedAt: null,
  });
  await attachOnboardingTourRoutes(page, state);

  await page.goto('/help');
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole('heading', { name: 'Hướng dẫn sử dụng', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Xem lại hướng dẫn nhanh', exact: true })).toHaveCount(0);
  await expect(page.getByText(/Tạo nhà hoặc tham gia nhà/)).toBeVisible();
});

test('TC-866: trang /help hiển thị ổn định ở nền Sáng/Tối và Chữ lớn không tràn ngang', async ({ page }) => {
  const state = createOnboardingTourState({ onboardingCompletedAt: '2026-11-20T10:00:00.000Z' });
  await attachOnboardingTourRoutes(page, state);

  for (const theme of ['light', 'dark']) {
    for (const large of [false, true]) {
      await page.addInitScript(
        ({ nextTheme, nextLarge }) => {
          localStorage.setItem('angia-theme', nextTheme);
          localStorage.setItem('angia-large-text', String(nextLarge));
        },
        { nextTheme: theme, nextLarge: large },
      );
      await page.goto('/help');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      if (large) {
        await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
      }
      await expect(page.getByRole('heading', { name: 'Hướng dẫn sử dụng', exact: true })).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
  }
});

test('TC-866: khi cuộn trang /help tới từng mục, mục lục bên trái tự cập nhật mục đang xem', async ({
  page,
}) => {
  const state = createOnboardingTourState({ onboardingCompletedAt: '2026-11-20T10:00:00.000Z' });
  await attachOnboardingTourRoutes(page, state);

  await page.goto('/help');
  const toc = page.getByRole('navigation', { name: 'Mục lục hướng dẫn', exact: true });
  await expect(toc).toBeVisible();

  const todayLink = toc.getByRole('link', { name: /Liều trong tuần/ });
  const docsLink = toc.getByRole('link', { name: /Chụp & tải ảnh giấy tờ/ });
  const accountLink = toc.getByRole('link', { name: /Thông báo & Quyền dữ liệu/ });
  await expect(todayLink).toHaveAttribute('aria-current', 'location');

  await page.evaluate(() => {
    const el = document.getElementById('buoc-3-giay-to');
    if (!el) throw new Error('Không tìm thấy #buoc-3-giay-to');
    const targetTop = el.getBoundingClientRect().top + window.scrollY - 100;
    window.scrollTo({ top: targetTop, behavior: 'instant' });
  });
  await expect(docsLink).toHaveAttribute('aria-current', 'location');
  await expect(todayLink).not.toHaveAttribute('aria-current', 'location');

  await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  });
  await expect(accountLink).toHaveAttribute('aria-current', 'location');
  await expect(docsLink).not.toHaveAttribute('aria-current', 'location');

  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await expect(todayLink).toHaveAttribute('aria-current', 'location');
  await expect(accountLink).not.toHaveAttribute('aria-current', 'location');
});
