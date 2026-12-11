import { expect, test, type Locator, type Page } from '@playwright/test';
import { attachOnboardingTourRoutes, createOnboardingTourState } from './onboardingTourFixture.js';

const FIRST_PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const SELF_PROFILE_ID = '22222222-2222-4222-8222-222222222222';

async function expectAccessibleTourPopover(popover: Locator) {
  const descriptionFontSize = await popover
    .locator('.driver-popover-description')
    .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  expect(descriptionFontSize).toBeGreaterThanOrEqual(16);

  const buttonHeights = await popover
    .locator('.driver-popover-footer button:visible')
    .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height));
  expect(buttonHeights.length).toBeGreaterThan(0);
  for (const height of buttonHeights) expect(height).toBeGreaterThanOrEqual(48);
}

async function advanceStep(popover: Locator, progress: string, title?: string) {
  await popover.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await expect(popover.locator('.driver-popover-progress-text')).toHaveText(progress);
  if (title) await expect(popover.locator('.driver-popover-title')).toHaveText(title);
}

async function expectMainTourWalkthrough(page: Page, expectedStep4Url: RegExp, isOwner: boolean) {
  const popover = page.locator('.angia-tour-popover');
  await expect(popover).toBeVisible();
  await expect(popover.locator('.driver-popover-progress-text')).toHaveText('1 / 7');

  await advanceStep(popover, '2 / 7', 'Liều trong tuần');
  await expect(page).toHaveURL(/\/(?:\?tour=1)?$/);

  await advanceStep(popover, '3 / 7', 'Tạo hồ sơ & đồng thuận');
  await expect(page).toHaveURL(/\/profiles$/);

  await advanceStep(popover, '4 / 7', 'Các tính năng trong Hồ sơ');
  await expect(page).toHaveURL(expectedStep4Url);

  await advanceStep(popover, '5 / 7', 'Cách chụp & tải ảnh giấy tờ');
  await expect(page).toHaveURL(/\/review$/);
  await expect(popover.locator('.driver-popover-description')).toContainText(
    'che thông tin cá nhân ngay trên máy trước khi tải lên',
  );

  await advanceStep(popover, '6 / 7', 'Cách mời thành viên');
  await expect(page).toHaveURL(/\/family\/home$/);
  if (isOwner) {
    await expect(popover.locator('.driver-popover-description')).toContainText('Chủ hộ');
  } else {
    await expect(popover.locator('.driver-popover-description')).not.toContainText('Chủ hộ');
  }

  await advanceStep(popover, '7 / 7', 'Thông báo & Cài đặt tài khoản');
  await expect(page).toHaveURL(/\/$/);
  return popover;
}

test('TC-863: tạo nhà từ /waiting không tự chạy tour; Chủ hộ xem lại đủ 7 bước, hỗ trợ Quay lại và không lưu hoàn tất', async ({
  page,
}) => {
  const state = createOnboardingTourState({ family: false, onboardingCompletedAt: null });
  await attachOnboardingTourRoutes(page, state);
  await page.goto('/waiting?step=create');
  await page.getByLabel('Năm sinh của bạn', { exact: true }).fill('1985');
  await page.getByLabel('Tên nhà', { exact: true }).fill('Nhà Lan');
  await page.getByRole('button', { name: 'Tạo nhà', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  const popover = page.locator('.angia-tour-popover');
  await expect(popover).toHaveCount(0);
  expect(state.completions).toEqual([]);

  await page.goto('/profiles');
  const checklist = page.getByRole('region', { name: 'Hướng dẫn bắt đầu từng bước' });
  await expect(checklist).toContainText('1/4 bước');
  await expect(checklist.getByRole('link', { name: 'Thêm thành viên' })).toHaveAttribute(
    'href',
    '/profiles/new',
  );

  await page.goto('/?tour=1');
  await expect(popover).toBeVisible();
  await expect(popover.locator('.driver-popover-title')).toHaveText('Chào mừng Chủ hộ đến với AN GEN');
  await expectAccessibleTourPopover(popover);

  await expectMainTourWalkthrough(
    page,
    new RegExp(`/profiles/${state.healthProfileId}(?:/(?:health|medications))?$`),
    true,
  );

  await popover.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(popover.locator('.driver-popover-progress-text')).toHaveText('6 / 7');
  await expect(page).toHaveURL(/\/family\/home$/);

  await advanceStep(popover, '7 / 7', 'Thông báo & Cài đặt tài khoản');
  await expect(page).toHaveURL(/\/$/);

  await popover.getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click();
  await expect(popover).toBeHidden();
  expect(state.completions).toEqual([]);

  await page.reload();
  const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
  await expect(
    desktop
      ? page.getByRole('combobox', { name: 'Tìm hồ sơ thành viên' })
      : page.getByRole('navigation', { name: 'Điều hướng chính' }),
  ).toBeVisible();
  await expect(popover).toHaveCount(0);
});

test('TC-863: khi đã có hồ sơ, bước 4 mở /profiles/:id và khoanh sáng Các mục hồ sơ', async ({ page }) => {
  const state = createOnboardingTourState({
    profiles: [{ id: FIRST_PROFILE_ID, displayName: 'Bà Ngoại', birthYear: 1952 }],
  });
  await attachOnboardingTourRoutes(page, state);
  await page.goto('/?tour=1');

  const popover = await expectMainTourWalkthrough(
    page,
    new RegExp(`/profiles/${FIRST_PROFILE_ID}(?:/(?:health|medications))?$`),
    true,
  );
  await popover.getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click();
  await expect(popover).toBeHidden();
  expect(state.completions).toEqual([]);
});

test('TC-863: Đồng quản lý chỉ xem lại 7 bước không nêu quyền Chủ hộ; Thành viên tự chạy 4 bước qua /my-profile', async ({
  browser,
}) => {
  const coContext = await browser.newContext();
  const coPage = await coContext.newPage();
  const coState = createOnboardingTourState({ isOwner: false, role: 'main' });
  await attachOnboardingTourRoutes(coPage, coState);
  await coPage.goto('/');
  await expect(coPage.locator('.angia-tour-popover')).toHaveCount(0);
  expect(coState.completions).toEqual([]);
  await coPage.goto('/?tour=1');
  await expect(coPage.locator('.angia-tour-popover .driver-popover-title')).toHaveText(
    'Chào mừng Đồng quản lý đến với AN GEN',
  );
  const coPopover = await expectMainTourWalkthrough(coPage, /\/profiles$/, false);
  await coPopover.getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click();
  await expect(coPopover).toBeHidden();
  expect(coState.completions).toEqual([]);
  await coContext.close();

  const linkedContext = await browser.newContext();
  const linkedPage = await linkedContext.newPage();
  const linkedState = createOnboardingTourState({
    isOwner: false,
    role: 'member',
    healthProfileId: SELF_PROFILE_ID,
  });
  await attachOnboardingTourRoutes(linkedPage, linkedState);
  await linkedPage.goto('/');
  const memberPopover = linkedPage.locator('.angia-tour-popover');
  await expect(memberPopover).toBeVisible();
  await expect(memberPopover.locator('.driver-popover-title')).toHaveText('Chào mừng đến với AN GEN');
  await expect(memberPopover.locator('.driver-popover-progress-text')).toHaveText('1 / 4');

  await advanceStep(memberPopover, '2 / 4', 'Liều trong tuần');
  await expect(linkedPage).toHaveURL(/\/me\/week$/);
  await advanceStep(memberPopover, '3 / 4', 'Các tính năng trong Hồ sơ của tôi');
  await expect(linkedPage).toHaveURL(/\/me\/medications$/);
  await expect(linkedPage.getByRole('navigation', { name: 'Các mục hồ sơ của tôi' })).toBeVisible();
  await advanceStep(memberPopover, '4 / 4', 'Thông báo & Tài khoản');
  await expect(linkedPage).toHaveURL(/\/me\/week$/);
  await linkedContext.close();
});

test('TC-864: tài khoản chưa có nhà tại /waiting không hiện tour và không gọi API hoàn tất', async ({
  page,
}) => {
  const state = createOnboardingTourState({ family: false, onboardingCompletedAt: null });
  await attachOnboardingTourRoutes(page, state);
  await page.goto('/waiting');
  await expect(page.getByRole('heading', { name: 'Bắt đầu', exact: true })).toBeVisible();
  await expect(page.locator('.angia-tour-popover')).toHaveCount(0);
  expect(state.completions).toEqual([]);
});

test('TC-865: bấm Bỏ qua không hiện lại trên trình duyệt mới; nhấn Escape đóng và lưu hoàn tất; /?tour=1 xem lại không gọi API', async ({
  page,
  browser,
}) => {
  const sharedState = createOnboardingTourState({
    isOwner: false,
    role: 'member',
    healthProfileId: SELF_PROFILE_ID,
    onboardingCompletedAt: null,
  });
  await attachOnboardingTourRoutes(page, sharedState);
  await page.goto('/');
  const popover = page.locator('.angia-tour-popover');
  await expect(popover).toBeVisible();
  await popover.getByRole('button', { name: 'Bỏ qua', exact: true }).click();
  await expect(popover).toBeHidden();
  expect(sharedState.completions).toEqual([{ csrf: 'csrf-tour' }]);

  const freshContext = await browser.newContext();
  const freshPage = await freshContext.newPage();
  await attachOnboardingTourRoutes(freshPage, sharedState);
  await freshPage.goto('/');
  // Thành viên không có ô tìm hồ sơ trên desktop; chờ trang Hôm nay dựng xong.
  await expect(freshPage.getByRole('heading', { name: 'Liều trong tuần', exact: true })).toBeVisible();
  await expect(freshPage.locator('.angia-tour-popover')).toHaveCount(0);
  await freshContext.close();

  const escapeContext = await browser.newContext();
  const escapePage = await escapeContext.newPage();
  const escapeState = createOnboardingTourState({
    accountId: '00000000-0000-4000-8000-000000000009',
    isOwner: false,
    role: 'member',
    healthProfileId: SELF_PROFILE_ID,
    onboardingCompletedAt: null,
  });
  await attachOnboardingTourRoutes(escapePage, escapeState);
  await escapePage.goto('/');
  await expect(escapePage.locator('.angia-tour-popover')).toBeVisible();
  await escapePage.keyboard.press('Escape');
  await expect(escapePage.locator('.angia-tour-popover')).toBeHidden();
  expect(escapeState.completions).toEqual([{ csrf: 'csrf-tour' }]);
  await escapeContext.close();

  const replayContext = await browser.newContext();
  const replayPage = await replayContext.newPage();
  const replayState = createOnboardingTourState({ onboardingCompletedAt: '2026-11-28T10:00:00.000Z' });
  await attachOnboardingTourRoutes(replayPage, replayState);
  await replayPage.goto('/?tour=1');
  const replayPopover = replayPage.locator('.angia-tour-popover');
  await expect(replayPopover).toBeVisible();
  await replayPopover.getByRole('button', { name: 'Bỏ qua', exact: true }).click();
  await expect(replayPopover).toBeHidden();
  await expect(replayPage).toHaveURL(/\/$/);
  expect(replayState.completions).toEqual([]);
  await replayContext.close();
});
