import { expect, test, type Page } from '@playwright/test';
import {
  POST_SAVE_ACCOUNT_ID,
  POST_SAVE_PROFILE_ID,
  POST_SAVE_SECOND_REVIEW_ID,
  setupPostSaveFixture,
  TWO_SLOT_PRESCRIPTION,
} from './postSaveReminderFixture.js';
import { REVIEW_ID } from './reviewFixture.js';

const LINKED_ACCOUNT_ID = '0199bc85-8918-7000-8000-000000000102';

async function submitManualPrescription(page: Page, slotLabel: string) {
  await page.goto(`/profiles/${POST_SAVE_PROFILE_ID}/manual?type=prescription`);
  await page.getByLabel('Ngày kê đơn *', { exact: true }).fill('2026-11-26');
  await page.getByLabel('Tên thuốc *', { exact: true }).fill('Amlodipin');
  await page.getByRole('button', { name: slotLabel, exact: true }).click();
  await page.getByLabel('Mỗi lần dùng', { exact: false }).fill('1');
  await page.getByLabel('Số ngày dùng', { exact: true }).fill('30');
  await page.getByRole('button', { name: 'Lưu vào sổ', exact: true }).click();
}

test('BR-039 nhánh 3 (≥ 18 chưa liên kết, 1 main): lưu đơn nhập tay mở Sheet, gợi ý sẵn và lưu gộp giờ', async ({
  page,
}) => {
  const { slotPuts, recipientPuts } = await setupPostSaveFixture(page, {
    birthYear: 1965,
    hasLinkedAccount: false,
    savedSlots: [{ slot: 'morning', time: '07:30' }],
    recipientsData: {
      mode: 'assigned',
      recipients: [],
      candidates: [{ accountId: POST_SAVE_ACCOUNT_ID, displayName: 'Lan' }],
    },
  });
  await submitManualPrescription(page, 'Sáng');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Lan (Bạn)')).toBeVisible();
  await expect(dialog.getByText('Chủ hộ')).toHaveCount(0);
  await expect(dialog.getByRole('checkbox')).toBeChecked();
  expect(slotPuts).toHaveLength(0);
  expect(recipientPuts).toHaveLength(0);
  await dialog.getByLabel('Giờ nhắc buổi tối').fill('20:00');
  await dialog.getByRole('button', { name: 'Lưu lịch nhắc', exact: true }).click();
  await expect(dialog.getByText('Đã bật lịch nhắc cho Mẹ Ngọc Lan.')).toBeVisible();
  expect(slotPuts).toEqual([{ slots: { morning: '07:30', evening: '20:00' } }]);
  expect(recipientPuts).toEqual([{ recipientAccountIds: [POST_SAVE_ACCOUNT_ID] }]);
  await dialog.getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Đã lưu vào sổ')).toBeVisible();
});

test('BR-074 nhánh 2 (17 tuổi chưa liên kết): duyệt /review/:id mở Sheet ẩn checkbox, không PUT recipients', async ({
  page,
}) => {
  const { slotPuts, recipientPuts } = await setupPostSaveFixture(page, {
    displayName: 'Bé An',
    birthYear: new Date().getFullYear() - 17,
    hasLinkedAccount: false,
    savedSlots: [{ slot: 'morning', time: '07:30' }],
    recipientsData: {
      mode: 'assigned',
      recipients: [],
      candidates: [{ accountId: POST_SAVE_ACCOUNT_ID, displayName: 'Lan' }],
    },
    forbidRecipientPut: true,
  });
  await page.goto(`/review/${REVIEW_ID}`);
  await page.getByRole('button', { name: 'Lưu vào sổ', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('checkbox')).toHaveCount(0);
  await expect(dialog.getByText(/dưới 18 tuổi chưa liên kết/)).toBeVisible();
  await expect(dialog.getByRole('link', { name: /Quản lý Người giám hộ/ })).toHaveAttribute(
    'href',
    `/profiles/${POST_SAVE_PROFILE_ID}/guardians`,
  );
  await dialog.getByLabel('Giờ nhắc buổi tối').fill('20:00');
  await dialog.getByRole('button', { name: 'Lưu lịch nhắc', exact: true }).click();
  await expect(dialog.getByText('Đã bật lịch nhắc cho Bé An.')).toBeVisible();
  expect(slotPuts).toEqual([{ slots: { morning: '07:30', evening: '20:00' } }]);
  expect(recipientPuts).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/review/${POST_SAVE_SECOND_REVIEW_ID}$`));
});

test('BR-039 nhánh 1 (đã liên kết): lưu đơn nhập tay chỉ cài giờ, không PUT recipients', async ({ page }) => {
  const { slotPuts, recipientPuts } = await setupPostSaveFixture(page, {
    birthYear: 1965,
    hasLinkedAccount: true,
    savedSlots: [{ slot: 'morning', time: '07:30' }],
    recipientsData: {
      mode: 'linked',
      recipients: [{ accountId: LINKED_ACCOUNT_ID, displayName: 'Mẹ Ngọc Lan' }],
      candidates: [],
    },
    forbidRecipientPut: true,
  });
  await submitManualPrescription(page, 'Sáng');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('checkbox')).toHaveCount(0);
  await expect(dialog.getByText(/đã liên kết tài khoản/)).toBeVisible();
  await dialog.getByLabel('Giờ nhắc buổi tối').fill('20:00');
  await dialog.getByRole('button', { name: 'Lưu lịch nhắc', exact: true }).click();
  await expect(dialog.getByText('Đã bật lịch nhắc cho Mẹ Ngọc Lan.')).toBeVisible();
  expect(slotPuts).toEqual([{ slots: { morning: '07:30', evening: '20:00' } }]);
  expect(recipientPuts).toHaveLength(0);
});

test('SPEC-025/027: đơn đã đủ giờ & người nhận hoặc chỉ có as_needed thì không mở Sheet', async ({
  page,
}) => {
  await setupPostSaveFixture(page, {
    birthYear: 1965,
    hasLinkedAccount: false,
    savedSlots: [
      { slot: 'morning', time: '07:30' },
      { slot: 'evening', time: '20:00' },
    ],
    recipientsData: {
      mode: 'assigned',
      recipients: [{ accountId: POST_SAVE_ACCOUNT_ID, displayName: 'Lan' }],
      candidates: [{ accountId: POST_SAVE_ACCOUNT_ID, displayName: 'Lan' }],
    },
  });
  await submitManualPrescription(page, 'Sáng');
  await expect(page.getByText('Đã lưu vào sổ')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await setupPostSaveFixture(page, {
    birthYear: 1965,
    hasLinkedAccount: false,
    savedSlots: [],
    recipientsData: {
      mode: 'assigned',
      recipients: [],
      candidates: [{ accountId: POST_SAVE_ACCOUNT_ID, displayName: 'Lan' }],
    },
    prescription: {
      ...TWO_SLOT_PRESCRIPTION,
      items: [{ ...TWO_SLOT_PRESCRIPTION.items[0]!, slots: ['as_needed'] }],
    },
  });
  await submitManualPrescription(page, 'Khi cần');
  await expect(page.getByText('Đã lưu vào sổ')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('BR-039 nhánh 3 đã có sẵn người nhận: PUT recipients lỗi lần 1 không tự đóng Sheet, giữ input để thử lại', async ({
  page,
}) => {
  const SECOND_MAIN_ID = '0199bc85-8918-7000-8000-000000000103';
  const { slotPuts, recipientPuts } = await setupPostSaveFixture(page, {
    birthYear: 1965,
    hasLinkedAccount: false,
    savedSlots: [{ slot: 'morning', time: '07:30' }],
    recipientsData: {
      mode: 'assigned',
      recipients: [{ accountId: POST_SAVE_ACCOUNT_ID, displayName: 'Lan' }],
      candidates: [
        { accountId: POST_SAVE_ACCOUNT_ID, displayName: 'Lan' },
        { accountId: SECOND_MAIN_ID, displayName: 'Hùng' },
      ],
    },
    failRecipientPutOnce: true,
  });
  await submitManualPrescription(page, 'Sáng');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Giờ nhắc buổi tối').fill('20:00');
  await dialog.getByRole('checkbox', { name: 'Hùng' }).check();
  await dialog.getByRole('button', { name: 'Lưu lịch nhắc', exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByLabel('Giờ nhắc buổi tối')).toHaveValue('20:00');
  await expect(dialog.getByRole('checkbox', { name: 'Hùng' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Lưu lịch nhắc', exact: true }).click();
  await expect(dialog.getByText('Đã bật lịch nhắc cho Mẹ Ngọc Lan.')).toBeVisible();
  expect(slotPuts.at(-1)).toEqual({ slots: { morning: '07:30', evening: '20:00' } });
  expect(recipientPuts).toEqual([{ recipientAccountIds: [POST_SAVE_ACCOUNT_ID, SECOND_MAIN_ID] }]);
});
