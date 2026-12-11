import { expect, test, type Page } from '@playwright/test';
import { reviewFixture } from './reviewFixture.js';

const RX_ID = '0199bc85-8918-7000-8000-000000000061';
const DOC_RX_ID = '0199bc85-8918-7000-8000-000000000062';
const DOC_PENDING_ID = '0199bc85-8918-7000-8000-000000000063';
const DOC_LAB_ID = '0199bc85-8918-7000-8000-000000000064';
const ITEM_ID = '0199bc85-8918-7000-8000-000000000065';
const COURSE_ID = '0199bc85-8918-7000-8000-000000000066';
const LAB_ID = '0199bc85-8918-7000-8000-000000000067';

function vietnamDate(offsetDays = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  if (offsetDays === 0) return today;
  const value = new Date(`${today}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offsetDays);
  return value.toISOString().slice(0, 10);
}

function makeSeed(profileId: string, issuedDate: string) {
  const baseFields = {
    name: 'Amlodipin',
    strength: '5 mg',
    quantityPerDose: 1,
    doseUnit: 'viên',
    slots: ['morning'],
  };
  const prescription = {
    id: RX_ID,
    healthProfileId: profileId,
    sourceDocumentId: DOC_RX_ID,
    issuedDate,
    revisitDate: null,
    facility: 'Bệnh viện Gia Định',
    diagnosis: null,
    manualWithoutSource: false,
    createdAt: `${issuedDate}T03:00:00.000Z`,
    items: [
      {
        id: ITEM_ID,
        ...baseFields,
        durationDays: 30,
        longTerm: false,
        externalUse: false,
        note: 'Uống sau ăn sáng',
        totalQuantity: 30,
        minIntervalText: null,
      },
    ],
  };
  const course = {
    id: COURSE_ID,
    healthProfileId: profileId,
    prescriptionItemId: ITEM_ID,
    source: 'prescription',
    ...baseFields,
    startDate: issuedDate,
    endDate: null,
    status: 'active',
    prescriptionIssuedDate: issuedDate,
    prescriptionId: RX_ID,
    prescriptionDiagnosis: 'Theo dõi tăng huyết áp',
    prescriptionFacility: 'Bệnh viện Đại học Y Dược',
    lastDoseAt: null,
    interval: null,
  };
  return { prescription, course };
}

function makeDocumentEntries(profileId: string, issuedDate: string, prescription: Record<string, unknown>) {
  const baseDoc = {
    origin: 'document',
    entryDate: issuedDate,
    dateKnown: true,
    createdAt: `${issuedDate}T03:00:00.000Z`,
    hasImage: true,
  };
  return {
    items: [
      {
        ...baseDoc,
        id: DOC_RX_ID,
        type: 'prescription',
        status: 'approved',
        records: { prescription, labResults: [], measurements: [] },
      },
      {
        ...baseDoc,
        id: DOC_PENDING_ID,
        type: 'prescription',
        status: 'pending_review',
        dateKnown: false,
        records: { prescription: null, labResults: [], measurements: [] },
      },
      {
        ...baseDoc,
        id: DOC_LAB_ID,
        type: 'lab_result',
        status: 'approved',
        records: {
          prescription: null,
          labResults: [
            {
              id: LAB_ID,
              healthProfileId: profileId,
              sourceDocumentId: DOC_LAB_ID,
              resultDate: issuedDate,
              testName: 'HbA1c',
              value: '6,8',
              unit: '%',
              referenceRange: null,
              facility: 'Bệnh viện Gia Định',
              manualWithoutSource: false,
              createdAt: `${issuedDate}T05:00:00.000Z`,
            },
          ],
          measurements: [],
        },
      },
    ],
    nextCursor: null,
  };
}

async function setupReuseRoutes(page: Page, issuedDate: string, simulateConflict = false) {
  const base = await reviewFixture(page);
  base.profile.familyId = 'family';
  const profileId = base.profile.id;
  const { prescription, course } = makeSeed(profileId, issuedDate);
  const reuseCalls: { body: Record<string, unknown>; csrf: string | undefined }[] = [];
  let chainFetches = 0;
  let detailFetches = 0;

  await page.route(`**/api/health-profiles/${profileId}/document-entries*`, (route) =>
    route.fulfill({ json: makeDocumentEntries(profileId, issuedDate, prescription) }),
  );
  await page.route(`**/api/health-profiles/${profileId}/prescriptions`, (route) => {
    chainFetches += 1;
    return route.fulfill({
      json: [
        {
          id: RX_ID,
          issuedDate,
          facility: 'Bệnh viện Gia Định',
          diagnosis: null,
          itemCount: 1,
          revisitDate: null,
          origin: 'document',
        },
      ],
    });
  });
  await page.route(`**/api/health-profiles/${profileId}/prescriptions/${RX_ID}`, (route) => {
    detailFetches += 1;
    return route.fulfill({ json: { prescription, previousId: null, nextId: null, courses: [], diff: null } });
  });
  await page.route(`**/api/health-profiles/${profileId}/prescriptions/${RX_ID}/reuse`, (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    reuseCalls.push({ body, csrf: route.request().headers()['x-csrf-token'] });
    const items = (body.items as Record<string, unknown>[]) ?? [];
    if (simulateConflict && !items[0]?.resolution) {
      return route.fulfill({
        status: 409,
        json: {
          error: {
            code: 'ERR_COURSE_CONFLICT_UNRESOLVED',
            message: 'Cần chọn cách xử lý thuốc trùng tên.',
            details: { conflicts: [{ itemIndexes: [0], nameNormalized: 'amlodipin', courses: [course] }] },
          },
        },
      });
    }
    return route.fulfill({ status: 201, json: { courses: [course] } });
  });

  return {
    profileId,
    reuseCalls,
    getChainFetches: () => chainFetches,
    getDetailFetches: () => detailFetches,
  };
}

test('TC-283 / TC-285: DocumentEntryCard dùng lại trực tiếp đơn kê cùng ngày hôm nay mặc định ngày mai', async ({
  page,
}) => {
  const today = vietnamDate(0);
  const tomorrow = vietnamDate(1);
  const { profileId, reuseCalls } = await setupReuseRoutes(page, today);

  await page.goto(`/profiles/${profileId}/documents`);
  const reuseButtons = page.getByRole('button', { name: 'Dùng lại đơn này', exact: true });
  await expect(reuseButtons).toHaveCount(1);
  await reuseButtons.click();

  await expect(page.getByLabel('Ngày bắt đầu')).toHaveValue(tomorrow);
  await expect(
    page.getByText('Đơn kê hôm nay: ngày bắt đầu sớm nhất là ngày mai (sau ngày kê).'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tạo đợt thuốc', exact: true }).click();

  await expect(page.getByText('Đã tạo 1 đợt thuốc.')).toBeVisible();
  expect(reuseCalls).toHaveLength(1);
  expect(reuseCalls[0]?.csrf).toBe('csrf');
  expect(reuseCalls[0]?.body.startDate).toBe(tomorrow);
});

test('TC-285 / TC-484: PrescriptionsPage dùng lại trực tiếp từ chuỗi đơn không mất màn hình thành công khi refetch', async ({
  page,
}) => {
  const issuedDate = vietnamDate(-5);
  const today = vietnamDate(0);
  const { profileId, reuseCalls, getChainFetches, getDetailFetches } = await setupReuseRoutes(
    page,
    issuedDate,
  );

  await page.goto(`/profiles/${profileId}/prescriptions`);
  await page.getByRole('button', { name: 'Dùng lại đơn này', exact: true }).click();
  await expect(page.getByLabel('Ngày bắt đầu')).toHaveValue(today);
  expect(getDetailFetches()).toBeGreaterThanOrEqual(1);

  await page.getByRole('button', { name: 'Tạo đợt thuốc', exact: true }).click();
  await expect(page.getByText('Đã tạo 1 đợt thuốc.')).toBeVisible();
  await expect.poll(() => getChainFetches()).toBeGreaterThanOrEqual(2);
  await expect(page.getByText('Đã tạo 1 đợt thuốc.')).toBeVisible();
  expect(reuseCalls).toHaveLength(1);
});

test('TC-285 / SPEC-015: PrescriptionDetailView dùng lại trực tiếp và xử lý xung đột thuốc trùng tên thành công', async ({
  page,
}) => {
  const issuedDate = vietnamDate(-5);
  const { profileId, reuseCalls } = await setupReuseRoutes(page, issuedDate, true);

  await page.goto(`/profiles/${profileId}/prescriptions/${RX_ID}`);
  await page.getByRole('button', { name: 'Dùng lại đơn này', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo đợt thuốc', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Cần chọn cách xử lý thuốc trùng tên' })).toBeVisible();
  await page.getByText('Thay thế', { exact: true }).click();
  await page.getByRole('button', { name: 'Lưu với lựa chọn này', exact: true }).click();

  await expect(page.getByText('Đã tạo 1 đợt thuốc.')).toBeVisible();
  expect(reuseCalls).toHaveLength(2);
  const resolvedItems = reuseCalls[1]?.body.items as {
    resolution?: string;
    expectedConflictCourseIds?: string[];
  }[];
  expect(resolvedItems[0]?.resolution).toBe('replace');
  expect(resolvedItems[0]?.expectedConflictCourseIds).toEqual([COURSE_ID]);
});
