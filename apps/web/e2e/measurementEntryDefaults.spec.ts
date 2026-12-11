import { expect, test, type Page } from '@playwright/test';
import { reviewFixture } from './reviewFixture.js';

const PROFILE_2_ID = '0199bc85-8918-7000-8000-000000000021';
const COURSE_PRN_ID = '0199bc85-8918-7000-8000-000000000071';
const ITEM_PRN_ID = '0199bc85-8918-7000-8000-000000000072';
const TEMP_ID = '0199bc85-8918-7000-8000-000000000073';
const DOSE_ID = '0199bc85-8918-7000-8000-000000000074';

function vietnamToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

async function setupManualFixture(page: Page) {
  const base = await reviewFixture(page);
  base.profile.familyId = 'family';
  const profile1 = base.profile;
  const profile2 = { ...profile1, id: PROFILE_2_ID, displayName: 'Ba Hùng' };
  const manualCalls: Record<string, unknown>[] = [];
  const tempCalls: Record<string, unknown>[] = [];
  const prnCalls: Record<string, unknown>[] = [];

  await page.route('**/api/health-profiles', (route) => route.fulfill({ json: [profile1, profile2] }));
  await page.route(`**/api/health-profiles/${profile1.id}/manual-records`, (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    manualCalls.push(body);
    const data = body.data as Record<string, unknown>;
    if (data?.kind === 'blood_pressure' && data?.systolic === 265 && !body.confirmOutOfRange) {
      return route.fulfill({
        status: 422,
        json: {
          error: {
            code: 'ERR_OUT_OF_RANGE_UNCONFIRMED',
            message: 'Ngoài khoảng khả dĩ.',
            details: { fields: ['systolic'] },
          },
        },
      });
    }
    return route.fulfill({ status: 201, json: { measurements: [], prescription: null, labResults: [] } });
  });
  await page.route(`**/api/health-profiles/${profile1.id}/temperatures*`, (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      tempCalls.push(body);
      return route.fulfill({
        status: 201,
        json: {
          id: TEMP_ID,
          celsius: body.celsius,
          measuredAt: body.measuredAt,
          recordedBy: null,
          recordedAt: '2026-11-04T07:00:00.000Z',
        },
      });
    }
    return route.fulfill({ json: [] });
  });
  await setupPrnRoutes(page, profile1.id, prnCalls);
  return { profile1, profile2, manualCalls, tempCalls, prnCalls };
}

async function setupPrnRoutes(page: Page, profileId: string, prnCalls: Record<string, unknown>[]) {
  const prnCourse = {
    id: COURSE_PRN_ID,
    healthProfileId: profileId,
    prescriptionItemId: ITEM_PRN_ID,
    source: 'prescription',
    name: 'Paracetamol',
    strength: '500 mg',
    quantityPerDose: 1,
    doseUnit: 'viên',
    slots: ['as_needed'],
    startDate: '2026-11-01',
    endDate: null,
    status: 'active',
    prescriptionIssuedDate: '2026-11-01',
    prescriptionId: null,
    prescriptionDiagnosis: null,
    prescriptionFacility: null,
    lastDoseAt: null,
    interval: null,
  };
  await page.route(`**/api/health-profiles/${profileId}/medication-courses/current`, (route) =>
    route.fulfill({ json: { today: '2026-11-04', courses: [prnCourse] } }),
  );
  await page.route(`**/api/health-profiles/${profileId}/medication-courses/stoppable`, (route) =>
    route.fulfill({ json: { today: '2026-11-04', courses: [prnCourse] } }),
  );
  await page.route(`**/api/health-profiles/${profileId}/reminders`, (route) => route.fulfill({ json: [] }));
  await page.route(`**/api/health-profiles/${profileId}/as-needed-doses*`, (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      prnCalls.push(body);
      return route.fulfill({
        status: 201,
        json: {
          id: DOSE_ID,
          courseId: COURSE_PRN_ID,
          givenAt: body.givenAt,
          quantity: null,
          unit: null,
          recordedBy: null,
          recordedAt: '2026-11-04T07:00:00.000Z',
        },
      });
    }
    return route.fulfill({ json: [] });
  });
}

test('TC-056 / TC-082 / SPEC-011: nhập tay không ảnh điền sẵn Bây giờ, nhớ đơn vị theo hồ sơ và cảnh báo ngoài biên không nhắc ảnh', async ({
  page,
}) => {
  const { profile1, profile2, manualCalls } = await setupManualFixture(page);
  await page.goto(`/profiles/${profile1.id}/manual`);
  await page.getByRole('button', { name: 'Máy đo cá nhân' }).click();

  await expect(page.locator('#measuredAt')).toHaveValue(vietnamToday());
  await expect(page.locator('#measuredTime')).toHaveValue(/^\d{2}:\d{2}$/);
  await page.locator('#measuredTime').fill('08:15');

  await page.getByText('Đường huyết', { exact: true }).click();
  await page.locator('#glucoseValue').fill('120');
  await page.locator('#glucoseUnit').selectOption('mg/dL');
  await page.getByRole('button', { name: /Lưu vào sổ/ }).click();
  await expect(page.getByText('Đã lưu vào sổ')).toBeVisible();

  // Mở lại trên cùng hồ sơ: đơn vị mg/dL đã được nhớ kèm ghi chú rõ ràng.
  await page.getByRole('button', { name: 'Nhập thêm', exact: true }).click();
  await page.getByRole('button', { name: 'Máy đo cá nhân' }).click();
  await page.getByText('Đường huyết', { exact: true }).click();
  await expect(page.locator('#glucoseUnit')).toHaveValue('mg/dL');
  await expect(
    page.getByText('Đơn vị đã nhớ từ lần nhập trước; vui lòng kiểm tra lại theo máy đo.'),
  ).toBeVisible();

  // Hồ sơ khác không bị tự chọn đơn vị của hồ sơ trước.
  await page.goto(`/profiles/${profile2.id}/manual`);
  await page.getByRole('button', { name: 'Máy đo cá nhân' }).click();
  await page.getByText('Đường huyết', { exact: true }).click();
  await expect(page.locator('#glucoseUnit')).toHaveValue('');

  // Ngoài khoảng khả dĩ khi nhập tay không ảnh: không nhắc ảnh, tick xác nhận và lưu được.
  await page.goto(`/profiles/${profile1.id}/manual`);
  await page.getByRole('button', { name: 'Máy đo cá nhân' }).click();
  await page.locator('#systolic').fill('265');
  await page.locator('#diastolic').fill('90');
  await page.getByRole('button', { name: /Lưu vào sổ/ }).click();

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Vui lòng kiểm tra lại để tránh gõ nhầm chữ số.');
  await expect(alert).not.toContainText('ảnh');
  await page.getByRole('checkbox', { name: 'Tôi đã kiểm tra lại, số đo đúng như trên máy' }).check();
  await page.getByRole('button', { name: /Lưu vào sổ/ }).click();
  await expect(page.getByText('Đã lưu vào sổ')).toBeVisible();
  expect(manualCalls[manualCalls.length - 1]?.confirmOutOfRange).toBe(true);
});

test('TC-500 / TC-498: form Nhiệt độ và PRN Khi cần điền sẵn Bây giờ (giờ VN), cho phép sửa và lưu', async ({
  page,
}) => {
  const { profile1, tempCalls, prnCalls } = await setupManualFixture(page);

  await page.goto(`/profiles/${profile1.id}/temperatures`);
  await page.getByRole('button', { name: 'Ghi nhiệt độ', exact: true }).click();
  const tempTime = page.getByLabel('Ngày giờ đo (giờ Việt Nam)');
  await expect(tempTime).toHaveValue(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  await tempTime.fill('2026-11-03T09:15');
  await page.getByLabel('Nhiệt độ (°C)').fill('37,2');
  await page.getByRole('button', { name: 'Lưu nhiệt độ', exact: true }).click();
  await expect.poll(() => tempCalls.length).toBe(1);
  expect(tempCalls[0]?.measuredAt).toBe('2026-11-03T02:15:00.000Z');

  await page.goto(`/profiles/${profile1.id}/medications`);
  await page.getByRole('button', { name: 'Ghi liều', exact: true }).click();
  const prnTime = page.getByLabel('Ngày/giờ đã cho (giờ Việt Nam)');
  await expect(prnTime).toHaveValue(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  await expect(page.getByLabel('Số lượng (tùy chọn)')).toHaveValue('');
  await expect(page.getByLabel('Đơn vị (tùy chọn)')).toHaveValue('');
  await prnTime.fill('2026-11-03T10:20');
  await page.getByRole('button', { name: 'Lưu liều', exact: true }).click();
  await expect.poll(() => prnCalls.length).toBe(1);
  expect(prnCalls[0]?.givenAt).toBe('2026-11-03T03:20:00.000Z');
});
