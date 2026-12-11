import { expect, test } from '@playwright/test';
import { currentLegal } from './accountFixture.js';

const PROFILE_ID = '00000000-0000-4000-8000-000000000002';
const RX_ID = '00000000-0000-4000-8000-000000000041';
const ITEM_ID = '00000000-0000-4000-8000-000000000042';
const COURSE_ID = '00000000-0000-4000-8000-000000000043';

const ROUTES: Record<string, unknown> = {
  '/api/me': {
    account: { id: 'acc-1', displayName: 'Mẹ', isSystemAdmin: false, healthProfileId: PROFILE_ID },
    family: { id: 'fam-1', name: 'Nhà Mẹ', isOwner: false },
    role: 'member',
    csrfToken: 'csrf',
    authMethod: 'local',
    hasLocalCredential: true,
    onboardingCompletedAt: '2026-12-01T00:00:00Z',
    emailStatus: { email: null, emailVerified: false, pendingEmail: null },
    features: { redactionSuggestions: false, localEnrollmentEnabled: false },
  },
  '/api/legal/current': currentLegal,
  '/api/browser-policy': { blockInspect: false },
  '/api/me/profile': {
    id: PROFILE_ID,
    displayName: 'Mẹ',
    birthYear: 1960,
    consentStatus: 'confirmed',
    showsVitals: true,
  },
  '/api/me/profile/reminders': [],
  '/api/me/profile/revisits': [],
  '/api/me/profile/medications/current': {
    today: '2026-12-10',
    courses: [
      {
        id: COURSE_ID,
        healthProfileId: PROFILE_ID,
        prescriptionItemId: ITEM_ID,
        source: 'prescription',
        name: 'Ambrolex',
        strength: '15mg/5ml',
        quantityPerDose: 1,
        doseUnit: 'ml',
        slots: ['morning'],
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        status: 'active',
        prescriptionIssuedDate: '2026-12-10',
        prescriptionId: RX_ID,
        prescriptionDiagnosis: 'Viêm mũi họng',
        prescriptionFacility: 'Phòng khám Nhi đồng',
        lastDoseAt: null,
        interval: null,
      },
    ],
  },
  [`/api/me/profile/prescriptions/${RX_ID}`]: {
    id: RX_ID,
    healthProfileId: PROFILE_ID,
    issuedDate: '2026-12-10',
    revisitDate: '2026-12-13',
    facility: 'Phòng khám Nhi đồng',
    diagnosis: 'Viêm mũi họng',
    manualWithoutSource: false,
    createdAt: '2026-12-10T01:00:00.000Z',
    items: [
      {
        id: ITEM_ID,
        name: 'Ambrolex',
        strength: '15mg/5ml',
        quantityPerDose: 1,
        externalUse: false,
        doseUnit: 'ml',
        slots: ['morning'],
        durationDays: 3,
        longTerm: false,
        note: null,
        totalQuantity: null,
        minIntervalText: null,
      },
    ],
  },
};

test('SPEC-018 / SPEC-042: member mở PrescriptionDetailSheet chỉ xem tại /me/medications, ẩn ảnh và dùng lại đơn', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path in ROUTES) return route.fulfill({ json: ROUTES[path] });
    return route.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } });
  });

  await page.goto('/me/medications');
  const pill = page.getByRole('button', { name: /Đơn 10\/12\/2026 · Viêm mũi họng/ });
  await expect(pill).toBeVisible();
  await pill.click();

  const sheet = page.getByRole('dialog', { name: 'Đơn thuốc ngày 10/12/2026' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('Viêm mũi họng', { exact: true })).toBeVisible();
  await expect(sheet.getByText('Phòng khám Nhi đồng', { exact: true })).toBeVisible();
  await expect(sheet.getByText('13/12/2026', { exact: true })).toBeVisible();
  await expect(sheet.getByText('Danh sách thuốc trong đơn (1 thuốc)', { exact: true })).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Xem ảnh đơn gốc' })).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: 'Dùng lại đơn này' })).toHaveCount(0);
});
