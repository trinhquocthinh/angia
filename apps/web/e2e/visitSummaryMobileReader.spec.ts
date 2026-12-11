import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/shared/api/schema.gen.js';
import { todayFixture } from './todayFixture.js';

type VisitSummary = components['schemas']['VisitSummary'];

const PROFILE_ID = '00000000-0000-4000-8000-000000000002';
const ACCOUNT_ID = '00000000-0000-4000-8000-000000000005';

const SAMPLE_SUMMARY: VisitSummary = {
  profile: { id: PROFILE_ID, displayName: 'Mẹ Ngọc Lan', birthYear: 1965 },
  showsVitals: true,
  createdAt: '2026-12-11T03:00:00.000Z',
  from: '2026-09-11',
  to: '2026-12-11',
  currentMedications: [
    {
      id: '00000000-0000-4000-8000-000000000101',
      healthProfileId: PROFILE_ID,
      prescriptionItemId: '00000000-0000-4000-8000-000000000102',
      source: 'prescription',
      name: 'Amlodipin',
      strength: '5 mg',
      quantityPerDose: 1,
      doseUnit: 'viên',
      slots: ['morning'],
      startDate: '2026-10-01',
      endDate: null,
      status: 'active',
      prescriptionIssuedDate: '2026-10-01',
      prescriptionId: null,
      prescriptionDiagnosis: null,
      prescriptionFacility: null,
      lastDoseAt: null,
      interval: null,
    },
  ],
  measurements: [
    {
      id: '00000000-0000-4000-8000-000000000103',
      healthProfileId: PROFILE_ID,
      sourceDocumentId: null,
      kind: 'blood_pressure',
      measuredOn: '2026-12-10',
      measuredTime: '07:30',
      systolic: 128,
      diastolic: 82,
      pulse: 72,
      glucoseValue: null,
      glucoseUnit: null,
      manualWithoutSource: true,
      createdAt: '2026-12-10T00:30:00.000Z',
    },
  ],
  latestLabResults: [
    {
      id: '00000000-0000-4000-8000-000000000104',
      healthProfileId: PROFILE_ID,
      sourceDocumentId: null,
      resultDate: '2026-12-01',
      testName: 'HbA1c',
      value: '6,4',
      unit: '%',
      referenceRange: '4,0 – 5,6',
      facility: 'BV Trung ương',
      manualWithoutSource: true,
      createdAt: '2026-12-01T08:00:00.000Z',
    },
  ],
  adherencePeriods: [
    {
      id: '00000000-0000-4000-8000-000000000105',
      healthProfileId: PROFILE_ID,
      medicationName: 'Amlodipin 5 mg',
      status: 'taking',
      fromDate: '2026-10-01',
      toDate: null,
    },
  ],
  painIssues: [
    {
      region: 'knee',
      side: 'right',
      title: 'Đau khi đi cầu thang',
      status: 'tracking',
      resolvedOn: null,
      entries: [
        {
          recordedAt: '2026-12-09T12:00:00.000Z',
          level: 4,
          note: 'Nhẹ buổi tối',
          createdBy: { accountId: ACCOUNT_ID, displayName: 'Minh Anh' },
        },
      ],
      exercises: [],
    },
  ],
  disclaimer: 'Tài liệu tổng hợp từ gia đình, không phải chỉ định y khoa.',
};

function buildSummary(showsVitals = true): VisitSummary {
  return {
    ...SAMPLE_SUMMARY,
    showsVitals,
    profile: { ...SAMPLE_SUMMARY.profile, birthYear: showsVitals ? 1965 : 2018 },
  };
}

async function setupSummary(page: Page, options: { role?: 'main' | 'member'; showsVitals?: boolean } = {}) {
  const role = options.role ?? 'main';
  const showsVitals = options.showsVitals ?? true;
  const state = await todayFixture(page, role);
  state.profiles[0] = {
    ...state.profiles[0]!,
    displayName: 'Mẹ Ngọc Lan',
    birthYear: showsVitals ? 1965 : 2018,
  };
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/visit-summary')) return route.fulfill({ json: buildSummary(showsVitals) });
    if (path === '/api/notifications/unread-count') return route.fulfill({ json: { count: 0 } });
    return route.fallback();
  });
}

test('SPEC-024/TC-859 — Mobile 360px mặc định Đọc trên điện thoại, giữ cổng in A4 và đổi qua lại A4 không tràn', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'chromium-desktop', 'Chỉ chạy trên project di động');
  await setupSummary(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/profiles/${PROFILE_ID}/summary`);

  const mobileBtn = page.getByRole('button', { name: 'Đọc trên điện thoại', exact: true });
  const a4Btn = page.getByRole('button', { name: 'Bản in A4', exact: true });
  await expect(mobileBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Thuốc đang dùng' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Số đo trong khoảng' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Xét nghiệm gần nhất' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Giai đoạn dùng thuốc' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Đau nhức & bài tập' })).toBeVisible();
  const reader = page.getByRole('article', { name: /Bản đọc trên điện thoại/ });
  await expect(reader.getByText('Tài liệu tổng hợp từ gia đình, không phải chỉ định y khoa.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  await expect(page.locator('body > .summary-print-root .summary-sheet')).toHaveCount(1);

  await a4Btn.click();
  await expect(a4Btn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#root .summary-sheet')).toBeVisible();
  await expect(page.locator('body > .summary-print-root .summary-sheet')).toHaveCount(1);

  await mobileBtn.click();
  await expect(mobileBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Thuốc đang dùng' })).toBeVisible();
});

test('TC-066/BR-049 — Mobile 360px Chữ lớn không tràn; hồ sơ < 16 tuổi ẩn hoàn toàn mục Số đo', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'chromium-desktop', 'Chỉ chạy trên project di động');
  await setupSummary(page, { showsVitals: false });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem('angia-theme', 'light');
    localStorage.setItem('angia-large-text', 'true');
  });
  await page.goto(`/profiles/${PROFILE_ID}/summary`);

  await expect(page.getByRole('heading', { name: 'Đau nhức & bài tập' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Số đo trong khoảng' })).toHaveCount(0);
  await expect(page.getByText('128/82')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
});

test('BR-005 — vai trò member bị chặn bởi RecipientNotice, không xem được bản tóm tắt', async ({ page }) => {
  await setupSummary(page, { role: 'member' });
  await page.goto(`/profiles/${PROFILE_ID}/summary`);
  await expect(page.locator('section[aria-labelledby="recipient-notice-title"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Thuốc đang dùng' })).toHaveCount(0);
  await expect(page.locator('.summary-sheet')).toHaveCount(0);
});

test('SPEC-024 — Desktop 1280px mặc định Bản in A4 và đổi qua lại Đọc trên điện thoại mượt mà', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium-desktop', 'Chỉ chạy trên project desktop');
  await setupSummary(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/profiles/${PROFILE_ID}/summary`);

  const mobileBtn = page.getByRole('button', { name: 'Đọc trên điện thoại', exact: true });
  const a4Btn = page.getByRole('button', { name: 'Bản in A4', exact: true });
  await expect(a4Btn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#root .summary-sheet')).toBeVisible();
  await expect(page.locator('body > .summary-print-root .summary-sheet')).toHaveCount(1);

  await mobileBtn.click();
  await expect(mobileBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Thuốc đang dùng' })).toBeVisible();

  await a4Btn.click();
  await expect(a4Btn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#root .summary-sheet')).toBeVisible();
});
