import { expect, test } from '@playwright/test';
import { fillLogin } from './accountChecks.js';
import { reminderFixture } from './reminderFixture.js';
import { REMINDER_ACCOUNT_ID, REMINDER_ID, REMINDER_PROFILE_ID } from './reminderUiSeed.js';
import { reminderLayoutCases } from './reminderLayoutCases.js';

const settingsPath = `/profiles/${REMINDER_PROFILE_ID}/reminders`;
reminderLayoutCases();

test('SPEC-081 — từ trạng thái rỗng lưu giờ và người nhận, giữ payload và CSRF', async ({ page }) => {
  const state = await reminderFixture(page, true);
  await page.goto(settingsPath);
  const card = page.getByRole('region', { name: 'Cài đặt giờ nhắc thuốc' });
  await expect(card.getByText('Chưa thiết lập khung giờ nhắc.', { exact: true })).toBeVisible();
  await expect(card.getByText('Chưa chỉ định người nhận nhắc.', { exact: true })).toBeVisible();
  await card.getByLabel('Sáng', { exact: true }).fill('07:30');
  await card.getByLabel('Tối', { exact: true }).fill('20:00');
  await card.getByRole('button', { name: 'Lưu giờ nhắc thuốc', exact: true }).click();
  await expect(card.getByRole('status').filter({ hasText: 'Đã lưu khung giờ nhắc.' })).toBeVisible();
  await card.getByRole('checkbox', { name: 'Lan', exact: true }).check();
  await card.getByRole('button', { name: 'Lưu người nhận', exact: true }).click();
  await expect(card.getByText('Đã lưu người nhận nhắc.', { exact: true })).toBeVisible();
  expect(state.writes.map(({ body, csrf }) => ({ body, csrf }))).toEqual([
    { body: { slots: { morning: '07:30', evening: '20:00' } }, csrf: 'csrf' },
    { body: { recipientAccountIds: [REMINDER_ACCOUNT_ID] }, csrf: 'csrf' },
  ]);
  await page.reload();
  await expect(card.getByLabel('Sáng', { exact: true })).toHaveValue('07:30');
  await expect(card.getByRole('checkbox', { name: 'Lan', exact: true })).toBeChecked();
  await expect(card.getByText('Chưa thiết lập khung giờ nhắc.', { exact: true })).toHaveCount(0);
});

test('SPEC-025 — giờ sai thứ tự chặn gửi và gắn lỗi vào đúng buổi', async ({ page }) => {
  const state = await reminderFixture(page);
  await page.goto(settingsPath);
  const card = page.getByRole('region', { name: 'Cài đặt giờ nhắc thuốc' });
  await card.getByLabel('Sáng', { exact: true }).fill('21:00');
  await card.getByRole('button', { name: 'Lưu giờ nhắc thuốc', exact: true }).click();
  await expect(card.getByRole('alert')).toBeVisible();
  await expect(card.getByLabel('Trưa', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  expect(state.writes).toHaveLength(0);
});

test('TC-816 — hồ sơ liên kết chỉ hiện người nhận cố định; hồ sơ trẻ dùng người giám hộ', async ({
  page,
}) => {
  const state = await reminderFixture(page);
  state.recipients.mode = 'linked';
  state.profile.hasLinkedAccount = true;
  await page.goto(settingsPath);
  await expect(page.getByText(/tài khoản liên kết/)).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lưu người nhận', exact: true })).toHaveCount(0);
  state.profile.hasLinkedAccount = false;
  state.profile.birthYear = new Date().getFullYear() - 6;
  await page.reload();
  await expect(page.getByRole('link', { name: 'Xem người giám hộ' })).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});

test('TC-486 — xác nhận cả buổi có khóa hủy 1,2 giây rồi hủy xác nhận đọc lại từ API', async ({ page }) => {
  const state = await reminderFixture(page);
  await page.goto(`/reminders/${REMINDER_ID}`);
  await expect(page.getByRole('list', { name: 'Thuốc trong buổi' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Đã dùng', exact: true }).click();
  const undo = page.getByRole('button', { name: 'Hủy xác nhận', exact: true });
  await expect(undo).toBeVisible();
  await expect(undo).toBeDisabled();
  await expect(page.getByText(/Đã dùng.*Lan/)).toBeVisible();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toBeVisible();
  expect(state.writes.map(({ method, csrf }) => ({ method, csrf }))).toEqual([
    { method: 'POST', csrf: 'csrf' },
    { method: 'DELETE', csrf: 'csrf' },
  ]);
});

test('TC-479 — tái khám có đơn/rỗng và quyền mở tóm tắt', async ({ page }) => {
  const state = await reminderFixture(page);
  await page.goto(`/revisit-reminders/${REMINDER_ID}`);
  await expect(page.getByRole('link', { name: 'Tóm tắt đi khám', exact: true })).toBeVisible();
  await expect(page.getByText('Đơn không ghi nơi khám', { exact: true })).toBeVisible();
  state.revisit.prescriptions = [];
  state.revisit.canOpenSummary = false;
  await page.reload();
  await expect(page.getByText('Không còn đơn thuốc gắn ngày hẹn này.', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tóm tắt đi khám', exact: true })).toHaveCount(0);
});

test('SPEC-035 — từ chối truy cập không lộ nội dung và không cho xác nhận', async ({ page }) => {
  const state = await reminderFixture(page);
  state.error = 404;
  for (const path of [`/reminders/${REMINDER_ID}`, `/revisit-reminders/${REMINDER_ID}`]) {
    await page.goto(path);
    await expect(page.getByRole('alert')).toHaveText('Không tìm thấy lời nhắc hoặc bạn không có quyền xem.');
    await expect(page.getByText('Vitamin mẫu A', { exact: false })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(0);
  }
});

test('TC-346 — mở lời nhắc khi chưa đăng nhập thì đăng nhập xong quay thẳng về lời nhắc', async ({
  page,
}) => {
  const state = await reminderFixture(page);
  state.household.signedIn = false;
  await page.route('**/api/auth/password-login', async (route) => {
    state.household.signedIn = true;
    await route.fulfill({
      json: {
        account: { id: 'account' },
        session: {
          csrfToken: 'csrf',
          expiresAt: '2027-01-01T00:00:00Z',
          passwordChangeRequired: false,
          passwordResetBy: null,
        },
      },
    });
  });
  await page.goto(`/reminders/${REMINDER_ID}`);
  await expect(page).toHaveURL(/\/login$/);
  await fillLogin(page);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/reminders/${REMINDER_ID}$`));
  await expect(page.getByText('Vitamin mẫu A', { exact: false })).toBeVisible();
});

test('TC-069 — nút "Tắt thông báo trên thiết bị này" khóa khi chưa đăng ký và mở khi đã đăng ký', async ({
  page,
}, testInfo) => {
  await reminderFixture(page);
  let registered = false;
  await page.route('**/api/me/push-config', (route) =>
    route.fulfill({ json: { enabled: true, publicKey: 'test-vapid-key', registered } }),
  );
  await page.goto('/notifications');
  const disable = page.getByRole('button', { name: 'Tắt thông báo trên thiết bị này' });
  await expect(disable).toBeVisible();
  await expect(disable).toBeDisabled();
  registered = true;
  await page.reload();
  if (testInfo.project.name === 'webkit-touch') {
    await expect(disable).toBeDisabled();
  } else {
    await expect(disable).toBeEnabled();
  }
});

test('TC-488 — lời nhắc hôm nay ở tab Thuốc hiện liên kết Cài đặt nhắc thuốc khi main không có quyền xác nhận', async ({
  page,
}) => {
  const state = await reminderFixture(page);
  await page.route(`**/api/health-profiles/${REMINDER_PROFILE_ID}/medication-courses/current`, (route) =>
    route.fulfill({ json: { courses: [] } }),
  );
  await page.route(`**/api/health-profiles/${REMINDER_PROFILE_ID}/reminders*`, (route) =>
    route.fulfill({
      json: [{ ...state.reminder, canConfirm: false, canUndo: false, confirmation: null }],
    }),
  );
  await page.goto(`/profiles/${REMINDER_PROFILE_ID}/medications`);
  const section = page.locator('section', {
    has: page.getByRole('heading', { name: 'Lời nhắc hôm nay', exact: true }),
  });
  await expect(section.getByText('Vitamin mẫu A', { exact: false })).toBeVisible();
  await expect(section.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(0);
  await expect(section.getByRole('link', { name: 'Cài đặt nhắc thuốc', exact: true })).toHaveAttribute(
    'href',
    `/account?profileId=${REMINDER_PROFILE_ID}`,
  );
});

test('SPEC-081/BR-005 — tài khoản member tự chỉnh 4 khung giờ nhắc ngay trên /account', async ({ page }) => {
  const state = await reminderFixture(page);
  state.household.role = 'member';
  state.household.linked = true;
  await page.goto('/account');
  const card = page.getByRole('region', { name: 'Cài đặt giờ nhắc thuốc' });
  await expect(card.getByRole('heading', { name: 'Cài đặt giờ nhắc thuốc', exact: true })).toBeVisible();
  await expect(card.getByRole('tablist', { name: 'Chọn hồ sơ' })).toHaveCount(0);
  await card.getByLabel('Sáng', { exact: true }).fill('06:45');
  await card.getByRole('button', { name: 'Lưu giờ nhắc thuốc', exact: true }).click();
  await expect(card.getByRole('status').filter({ hasText: 'Đã lưu khung giờ nhắc.' })).toBeVisible();
  expect(state.writes).toEqual([
    {
      path: '/api/me/profile/dose-slots',
      method: 'PUT',
      body: { slots: { morning: '06:45', noon: '12:00', afternoon: '17:00', evening: '20:00' } },
      csrf: 'csrf',
    },
  ]);
  await expect(card.getByRole('checkbox')).toHaveCount(0);
});
