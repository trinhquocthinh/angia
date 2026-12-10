import { expect, test, type Page } from '@playwright/test';
import { currentLegal } from './accountFixture.js';

interface CreatedCall {
  body: Record<string, unknown>;
  csrf: string | undefined;
}

async function attachNewProfileRoutes(page: Page) {
  const createdCalls: CreatedCall[] = [];
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (path === '/api/me') {
      return route.fulfill({
        json: {
          account: { id: 'acc-1', displayName: 'Lan', isSystemAdmin: false, healthProfileId: null },
          family: { id: 'fam-1', name: 'Nhà Lan', isOwner: true },
          role: 'main',
          csrfToken: 'csrf-profile',
          authMethod: 'local',
          hasLocalCredential: true,
          onboardingCompletedAt: '2026-11-28T12:00:00.000Z',
          emailStatus: { email: null, emailVerified: false, pendingEmail: null },
          features: { redactionSuggestions: false, localEnrollmentEnabled: false },
        },
      });
    }
    if (path === '/api/legal/current') return route.fulfill({ json: currentLegal });
    if (path === '/api/browser-policy') return route.fulfill({ json: { blockInspect: false } });
    if (path === '/api/health-profiles/linkable-accounts') {
      return route.fulfill({ json: [{ id: 'acc-1', displayName: 'Lan' }] });
    }
    if (path === '/api/documents/review-queue')
      return route.fulfill({ json: { items: [], nextCursor: null } });
    if (path === '/api/health-profiles' && method === 'GET') return route.fulfill({ json: [] });
    if (path === '/api/health-profiles' && method === 'POST') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      createdCalls.push({ body, csrf: route.request().headers()['x-csrf-token'] });
      return route.fulfill({
        status: 201,
        json: { id: 'prof-new', displayName: body.displayName, birthYear: body.birthYear },
      });
    }
    return route.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } });
  });
  return createdCalls;
}

test('TC-558 / SPEC-004: đồng bộ live Tên người đồng ý theo self, dừng khi sửa/xóa trắng, guardian xóa trắng và nút chính Tạo hồ sơ ngay', async ({
  page,
}) => {
  const createdCalls = await attachNewProfileRoutes(page);
  await page.goto('/profiles/new');

  const submitBtn = page.getByRole('button', { name: 'Tạo hồ sơ ngay', exact: true });
  const metricsBtn = page.getByRole('button', { name: 'Thêm chỉ số (tùy chọn)', exact: true });
  const checkbox = page.getByRole('checkbox', { name: 'Tôi đã hỏi và được đồng ý' });
  const nameInput = page.getByLabel('Tên thân mật');
  const yearInput = page.getByLabel('Năm sinh');
  const basisSelect = page.getByLabel('Ai đã đồng ý?');
  const respondentInput = page.getByLabel('Tên người đồng ý');

  await expect(submitBtn).toHaveAttribute('type', 'submit');
  await expect(metricsBtn).toHaveAttribute('type', 'button');
  await expect(checkbox).not.toBeChecked();

  await nameInput.fill('Bà Hoa');
  await yearInput.fill('1959');
  await checkbox.check();
  await basisSelect.selectOption('self');
  await expect(respondentInput).toHaveValue('Bà Hoa');

  // Đồng bộ live khi chưa tự sửa tay.
  await nameInput.fill('Bà Trần Hoa');
  await expect(respondentInput).toHaveValue('Bà Trần Hoa');

  // Xóa trắng ô tên đồng ý sẽ dừng đồng bộ live.
  await respondentInput.fill('');
  await nameInput.fill('Bà Nội');
  await expect(respondentInput).toHaveValue('');

  // Chọn guardian xóa trắng và tuyệt đối không tự điền khi sửa tên hồ sơ.
  await basisSelect.selectOption('guardian');
  await expect(respondentInput).toHaveValue('');
  await nameInput.fill('Bé An');
  await expect(respondentInput).toHaveValue('');

  // Gõ tên giám hộ rồi chuyển lại self: reset cờ, điền tên hồ sơ hiện tại và tiếp tục đồng bộ live.
  await respondentInput.fill('Mẹ');
  await basisSelect.selectOption('self');
  await expect(respondentInput).toHaveValue('Bé An');
  await nameInput.fill('Bé An Nhiên');
  await expect(respondentInput).toHaveValue('Bé An Nhiên');

  // Nút phụ mở Bước 2 có nút Tạo hồ sơ, rồi quay lại Bước 1 (không bị phantom submit) trước khi tạo ngay.
  await metricsBtn.click();
  await expect(page.getByRole('button', { name: 'Tạo hồ sơ', exact: true })).toBeVisible();
  expect(createdCalls).toEqual([]);
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(submitBtn).toBeVisible();
  expect(createdCalls).toEqual([]);
  await submitBtn.click();

  await expect(page).toHaveURL(/\/\?view=profiles$/);
  expect(createdCalls).toEqual([
    {
      csrf: 'csrf-profile',
      body: {
        displayName: 'Bé An Nhiên',
        birthYear: 1959,
        consent: {
          kind: 'attestation',
          attestation: true,
          basis: 'self',
          respondentName: 'Bé An Nhiên',
        },
      },
    },
  ]);
});

test('TC-964 / SPEC-004: nhấn Enter ở Bước 1 gọi submit Tạo hồ sơ ngay bỏ qua Bước 2', async ({ page }) => {
  const createdCalls = await attachNewProfileRoutes(page);
  await page.goto('/profiles/new');

  await page.getByLabel('Tên thân mật').fill('Ông Ba');
  await page.getByLabel('Năm sinh').fill('1955');
  await page.getByRole('checkbox', { name: 'Tôi đã hỏi và được đồng ý' }).check();
  await page.getByLabel('Ai đã đồng ý?').selectOption('self');
  await page.getByLabel('Năm sinh').press('Enter');

  await expect(page).toHaveURL(/\/\?view=profiles$/);
  expect(createdCalls).toEqual([
    {
      csrf: 'csrf-profile',
      body: {
        displayName: 'Ông Ba',
        birthYear: 1955,
        consent: {
          kind: 'attestation',
          attestation: true,
          basis: 'self',
          respondentName: 'Ông Ba',
        },
      },
    },
  ]);
});
