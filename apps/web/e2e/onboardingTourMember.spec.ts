import { expect, test } from '@playwright/test';
import { attachOnboardingTourRoutes, createOnboardingTourState } from './onboardingTourFixture.js';

const UNLINKED_MEMBER_TODAY_BODY =
  'Khi hồ sơ của bạn được liên kết và có lịch thuốc, dải tuần cùng các buổi uống sẽ hiện tại đây để bạn theo dõi và bấm Đã dùng.';

test('TC-863 / SPEC-082: Thành viên chưa liên kết đi hết 4 bước auto-tour, giữ Bước 3 tại /profiles và lưu hoàn tất', async ({
  page,
}) => {
  const visitedPaths: string[] = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) visitedPaths.push(new URL(frame.url()).pathname);
  });

  const state = createOnboardingTourState({
    isOwner: false,
    role: 'member',
    healthProfileId: null,
    hasMedicationData: false,
    onboardingCompletedAt: null,
  });
  await attachOnboardingTourRoutes(page, state);
  await page.goto('/');

  const popover = page.locator('.angia-tour-popover');
  await expect(popover).toBeVisible();
  await expect(popover.locator('.driver-popover-title')).toHaveText('Chào mừng đến với AN GEN');
  await expect(popover.locator('.driver-popover-progress-text')).toHaveText('1 / 4');

  // Bước 2 tại /: khoanh .profile-home-shell và hiện lời dẫn khi chưa có .today-shell.
  await popover.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await expect(popover.locator('.driver-popover-progress-text')).toHaveText('2 / 4');
  await expect(popover.locator('.driver-popover-title')).toHaveText('Liều trong tuần');
  await expect(popover.locator('.driver-popover-description')).toHaveText(UNLINKED_MEMBER_TODAY_BODY);
  await expect(page).toHaveURL(/\/me\/week$/);
  await expect(page.locator('.profile-home-shell.driver-active-element')).toBeVisible();

  // Bước 3 tại /profiles: khoanh RecipientNotice và không chuyển sang /me/medications.
  await popover.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await expect(popover.locator('.driver-popover-progress-text')).toHaveText('3 / 4');
  await expect(popover.locator('.driver-popover-title')).toHaveText('Các tính năng trong Hồ sơ của tôi');
  await expect(page).toHaveURL(/\/profiles$/);
  await expect(
    page.locator('section[aria-labelledby="recipient-notice-title"].driver-active-element'),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bạn là thành viên nhận nhắc thuốc' })).toBeVisible();

  // Bước 4 tại /me/week: khoanh chuông/tài khoản và bấm Bắt đầu dùng gọi POST /api/me/onboarding-completion.
  await popover.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await expect(popover.locator('.driver-popover-progress-text')).toHaveText('4 / 4');
  await expect(popover.locator('.driver-popover-title')).toHaveText('Thông báo & Tài khoản');
  await expect(page).toHaveURL(/\/me\/week$/);
  await expect(
    page.locator(
      'a[href="/notifications"].driver-active-element, button[aria-label="Tài khoản"].driver-active-element',
    ),
  ).toBeVisible();

  await popover.getByRole('button', { name: 'Bắt đầu dùng', exact: true }).click();
  await expect(popover).toBeHidden();
  expect(state.completions).toEqual([{ csrf: 'csrf-tour' }]);
  expect(visitedPaths).not.toContain('/me/medications');
  expect(visitedPaths).not.toContain('/my-profile');
});
