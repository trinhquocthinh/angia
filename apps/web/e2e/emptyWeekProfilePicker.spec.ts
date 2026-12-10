import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/shared/api/schema.gen.js';
import { todayFixture } from './todayFixture.js';

type ProfileListItem = components['schemas']['ProfileListItem'];

const LAN_ID = '00000000-0000-4000-8000-000000000002';
const TUAN_ID = '00000000-0000-4000-8000-000000000003';
const AN_ID = '00000000-0000-4000-8000-000000000011';
const PENDING_ID = '00000000-0000-4000-8000-000000000012';
const ACCOUNT_ID = '00000000-0000-4000-8000-000000000005';

async function setupEmptyWeek(
  page: Page,
  role: 'main' | 'member',
  buildProfiles: (base: ProfileListItem) => ProfileListItem[],
) {
  const state = await todayFixture(page, role);
  state.week.days.forEach((day) => {
    day.profiles = [];
  });
  const base = state.profiles[0]!;
  state.profiles = buildProfiles(base);
  const writes: { method: string; path: string }[] = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET' && request.method() !== 'HEAD') {
      writes.push({ method: request.method(), path });
    }
    if (path.endsWith('/dose-slots')) {
      return route.fulfill({ json: [{ slot: 'morning', time: '07:30' }] });
    }
    if (path.endsWith('/reminder-recipients')) {
      return route.fulfill({
        json: {
          mode: 'assigned',
          recipients: [{ accountId: ACCOUNT_ID, displayName: 'Mẹ Ngọc Lan' }],
          candidates: [{ accountId: ACCOUNT_ID, displayName: 'Mẹ Ngọc Lan' }],
        },
      });
    }
    if (path === '/api/notifications/unread-count') {
      return route.fulfill({ json: { count: 0 } });
    }
    return route.fallback();
  });
  return { state, writes };
}

test('SPEC-079/025 — nhà ≥ 2 hồ sơ confirmed + 1 pending: mở Sheet bằng bàn phím, Escape trả focus, chọn hồ sơ sang /reminders không gọi PUT', async ({
  page,
}) => {
  const { writes } = await setupEmptyWeek(page, 'main', (base) => [
    { ...base, id: LAN_ID, displayName: 'Mẹ Ngọc Lan', birthYear: 1965, consentStatus: 'confirmed' },
    {
      ...base,
      id: TUAN_ID,
      displayName: 'Ba Minh Tuấn',
      birthYear: 1962,
      consentStatus: 'confirmed',
      hasLinkedAccount: false,
    },
    {
      ...base,
      id: AN_ID,
      displayName: 'Bé An',
      birthYear: 2018,
      consentStatus: 'confirmed',
      hasLinkedAccount: false,
    },
    {
      ...base,
      id: PENDING_ID,
      displayName: 'Bác Hai Chưa Đồng Ý',
      birthYear: 1958,
      consentStatus: 'pending',
      hasLinkedAccount: false,
    },
  ]);

  await page.goto('/');
  const empty = page.getByRole('region', { name: 'Tuần không có liều' });
  const trigger = empty.getByRole('button', { name: 'Cài đặt nhắc thuốc' });
  await expect(trigger).toBeVisible();

  await trigger.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog', { name: 'Chọn hồ sơ cài đặt nhắc thuốc' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Chọn người thân để mở trang cài khung giờ nhắc của hồ sơ đó.');
  await expect(dialog.getByRole('link', { name: /Mẹ Ngọc Lan/ })).toContainText('61 tuổi');
  await expect(dialog.getByRole('link', { name: /Ba Minh Tuấn/ })).toContainText('64 tuổi');
  await expect(dialog.getByRole('link', { name: /Bé An/ })).toContainText('8 tuổi');
  await expect(dialog).not.toContainText('Bác Hai Chưa Đồng Ý');
  await expect(dialog).toContainText(
    '1 hồ sơ chưa xác nhận đồng ý nên không hiện ở đây. Bạn có thể hoàn tất đồng ý trong mục Hồ sơ.',
  );

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('link', { name: /Ba Minh Tuấn/ }).click();
  await expect(page).toHaveURL(new RegExp(`/profiles/${TUAN_ID}/reminders$`));
  await expect(page.getByRole('heading', { name: 'Khung giờ nhắc' })).toBeVisible();
  expect(writes).toEqual([]);
});

test('SPEC-079/025 — nhà chỉ có 1 hồ sơ confirmed (+ 1 pending) đi thẳng /profiles/:id/reminders không mở Sheet', async ({
  page,
}) => {
  const { writes } = await setupEmptyWeek(page, 'main', (base) => [
    { ...base, id: LAN_ID, displayName: 'Mẹ Ngọc Lan', birthYear: 1965, consentStatus: 'confirmed' },
    {
      ...base,
      id: PENDING_ID,
      displayName: 'Bác Hai Chưa Đồng Ý',
      birthYear: 1958,
      consentStatus: 'pending',
      hasLinkedAccount: false,
    },
  ]);

  await page.goto('/');
  const empty = page.getByRole('region', { name: 'Tuần không có liều' });
  const link = empty.getByRole('link', { name: 'Cài đặt nhắc thuốc' });
  await expect(link).toHaveAttribute('href', `/profiles/${LAN_ID}/reminders`);
  await expect(empty.getByRole('button', { name: 'Cài đặt nhắc thuốc' })).toHaveCount(0);

  await link.click();
  await expect(page).toHaveURL(new RegExp(`/profiles/${LAN_ID}/reminders$`));
  await expect(page.getByRole('dialog', { name: 'Chọn hồ sơ cài đặt nhắc thuốc' })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('SPEC-079 — nhà có 0 hồ sơ confirmed (chỉ có 1 pending) vẫn dẫn sang /?view=profiles', async ({
  page,
}) => {
  await setupEmptyWeek(page, 'main', (base) => [
    {
      ...base,
      id: PENDING_ID,
      displayName: 'Bác Hai Chưa Đồng Ý',
      birthYear: 1958,
      consentStatus: 'pending',
      hasLinkedAccount: false,
    },
  ]);

  await page.goto('/');
  const empty = page.getByRole('region', { name: 'Tuần không có liều' });
  await expect(empty.getByRole('link', { name: 'Cài đặt nhắc thuốc' })).toHaveAttribute(
    'href',
    '/?view=profiles',
  );
  await expect(empty.getByRole('button', { name: 'Cài đặt nhắc thuốc' })).toHaveCount(0);
});

test('SPEC-079 — vai trò member đi thẳng /my-profile, không mở Sheet và không lộ /profiles/:id/reminders', async ({
  page,
}) => {
  await setupEmptyWeek(page, 'member', (base) => [
    { ...base, id: LAN_ID, displayName: 'Mẹ Ngọc Lan', birthYear: 1965, consentStatus: 'confirmed' },
    { ...base, id: TUAN_ID, displayName: 'Ba Minh Tuấn', birthYear: 1962, consentStatus: 'confirmed' },
  ]);

  await page.goto('/');
  const empty = page.getByRole('region', { name: 'Tuần không có liều' });
  await expect(empty.getByRole('link', { name: 'Cài đặt nhắc thuốc' })).toHaveAttribute(
    'href',
    '/my-profile',
  );
  await expect(empty.getByRole('button', { name: 'Cài đặt nhắc thuốc' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Chọn hồ sơ cài đặt nhắc thuốc' })).toHaveCount(0);
});
