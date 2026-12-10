import { expect, test } from '@playwright/test';
import { todayFixture } from './todayFixture.js';

test.use({ viewport: { width: 360, height: 800 } });
const takenLabel = 'Đã dùng · Mẹ · 07:32';

for (const theme of ['light', 'dark']) {
  test(`TC-852/853/854: xác nhận và hủy liều trong tuần ở 360 px — ${theme}`, async ({ page }) => {
    const state = await todayFixture(page);
    await page.addInitScript((value) => localStorage.setItem('angia-theme', value), theme);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Liều trong tuần', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const buttons = page.getByRole('button', { name: 'Đã dùng', exact: true });
    await expect(buttons).toHaveCount(2);
    for (const button of await buttons.all()) {
      const size = await button.evaluate((element) => ({
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
        font: parseFloat(getComputedStyle(element).fontSize),
      }));
      expect(size.width).toBeGreaterThanOrEqual(46);
      expect(size.height).toBeGreaterThanOrEqual(46);
      expect(size.font).toBeGreaterThanOrEqual(14);
    }
    await buttons.first().click();
    await expect(page.getByText(takenLabel, { exact: true })).toBeVisible();
    await expect(buttons).toHaveCount(1);
    expect(state.writes).toEqual([{ method: 'POST', csrf: 'csrf' }]);
    const undo = page.getByRole('button', { name: 'Hủy xác nhận' });
    await expect(undo).toBeDisabled();
    const undoSize = await undo.evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      font: parseFloat(getComputedStyle(element).fontSize),
    }));
    expect(undoSize.width).toBeGreaterThanOrEqual(46);
    expect(undoSize.height).toBeGreaterThanOrEqual(46);
    expect(undoSize.font).toBeGreaterThanOrEqual(14);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(buttons).toHaveCount(2);
    await expect(page.getByText(takenLabel, { exact: true })).toHaveCount(0);
    expect(state.writes[1]).toEqual({ method: 'DELETE', csrf: 'csrf' });
    expect(state.reads).toEqual(Array<string>(3).fill('/api/me/profile/dose-week'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('TC-855: thành viên rút đồng thuận thấy lối quản lý liên kết và không có nút xác nhận', async ({
  page,
}) => {
  const state = await todayFixture(page);
  state.consentStatus = 'withdrawn';
  await page.goto('/');
  const notice = page.getByRole('region', { name: 'Cần đồng thuận lưu dữ liệu' });
  await expect(notice.getByRole('heading', { name: 'Hồ sơ chưa được đồng ý lưu dữ liệu' })).toBeVisible();
  await expect(notice.getByRole('link', { name: 'Quản lý liên kết hồ sơ' })).toHaveAttribute(
    'href',
    '/?view=profiles',
  );
  await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(0);
  expect(state.reads).toEqual(['/api/me/profile/dose-week']);
  expect(state.writes).toEqual([]);
});

for (const role of ['main', 'member'] as const) {
  test(`SPEC-089: phạm vi tuần theo vai trò ${role}`, async ({ page }) => {
    const state = await todayFixture(page, role);
    if (role === 'main') state.session.account.healthProfileId = null;
    await page.goto('/');
    const timeline = page.getByLabel('Dòng thời gian liều thuốc trong ngày');
    await expect(timeline.getByText('Mẹ', { exact: true })).toHaveCount(2);
    await expect(timeline.getByText('Ba', { exact: true })).toHaveCount(role === 'main' ? 1 : 0);
    await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(
      role === 'main' ? 3 : 2,
    );
    expect(state.reads).toEqual([role === 'main' ? '/api/family/dose-week' : '/api/me/profile/dose-week']);
  });
}

test('TC-852: lỗi đọc tuần có thử lại và phục hồi', async ({ page }) => {
  const state = await todayFixture(page);
  state.readError = true;
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Không thể tải liều trong tuần.');
  state.readError = false;
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(2);
  expect(state.reads).toEqual(Array<string>(2).fill('/api/me/profile/dose-week'));
});

test('TC-853: lỗi ghi giữ nút và thử lại đúng thao tác', async ({ page }) => {
  const state = await todayFixture(page);
  state.writeError = true;
  await page.goto('/');
  await page.getByRole('button', { name: 'Đã dùng', exact: true }).first().click();
  await expect(page.getByRole('alert')).toContainText('Không thể cập nhật');
  await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(2);
  await expect(page.getByText(takenLabel, { exact: true })).toHaveCount(0);
  state.writeError = false;
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText(takenLabel, { exact: true })).toBeVisible();
  expect(state.writes).toEqual(Array.from({ length: 2 }, () => ({ method: 'POST', csrf: 'csrf' })));
});

test('TC-852/853: tải tuần, khóa gửi lặp và chờ đọc lại trước khi hiện người xác nhận', async ({ page }) => {
  const state = await todayFixture(page);
  let releaseRead!: () => void;
  let readGate = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  await page.route('**/api/me/profile/dose-week', async (route) => {
    await readGate;
    await route.fallback();
  });
  await page.goto('/');
  await expect(page.getByText('Đang tải liều trong tuần…')).toBeVisible();
  releaseRead();
  const button = page.getByRole('button', { name: 'Đã dùng', exact: true }).first();
  await expect(button).toBeVisible();
  readGate = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  let releaseWrite!: () => void;
  const writeGate = new Promise<void>((resolve) => {
    releaseWrite = resolve;
  });
  let attempts = 0;
  await page.route('**/api/reminders/*/dose-confirmation', async (route) => {
    attempts += 1;
    await writeGate;
    await route.fallback();
  });
  await button.click();
  const pending = page.getByRole('button', { name: 'Đang xác nhận…' });
  await expect(pending).toBeDisabled();
  await pending.dispatchEvent('click');
  await expect.poll(() => attempts).toBe(1);
  await expect(page.getByText(takenLabel, { exact: true })).toHaveCount(0);
  releaseWrite();
  await expect.poll(() => state.writes.length).toBe(1);
  await expect(pending).toBeDisabled();
  await expect(page.getByText(takenLabel, { exact: true })).toHaveCount(0);
  releaseRead();
  await expect(page.getByText(takenLabel, { exact: true })).toBeVisible();
  expect(attempts).toBe(1);
  expect(state.reads).toHaveLength(2);
});

test('SPEC-089: chọn ngày tương lai hiện số buổi và không có thao tác xác nhận', async ({ page }) => {
  await todayFixture(page);
  await page.goto('/');
  const tomorrow = page.getByRole('button', { name: 'Thứ 5 ngày 12, 1 buổi', exact: true });
  await tomorrow.click();
  await expect(tomorrow).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('1 buổi', { exact: true }).last()).toBeVisible();
  await expect(page.getByLabel('Dòng thời gian liều thuốc trong ngày')).toContainText('Thuốc trong lời nhắc');
  await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hủy xác nhận' })).toHaveCount(0);
  await expect(page.getByText('Chưa dùng', { exact: true })).toHaveCount(0);
});

test('SPEC-089: ngày trống có dấu hiệu trên lịch, thẻ trống và lối về hôm nay', async ({ page }) => {
  await todayFixture(page);
  await page.goto('/');
  const empty = page.getByRole('button', { name: 'Thứ 6 ngày 13, không có liều', exact: true });
  await expect(empty.getByText('Trống', { exact: true })).toBeVisible();
  await empty.click();
  await expect(empty).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Ngày không có liều' })).toContainText(
    'Không có liều nào trong ngày này',
  );
  await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Về hôm nay (Thứ 4, 11/11)' }).click();
  await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(2);
});

for (const role of ['main', 'member'] as const) {
  test(`SPEC-089: tuần rỗng có màn trống và cài đặt theo vai trò ${role}`, async ({ page }) => {
    const state = await todayFixture(page, role);
    state.week.days.forEach((day) => {
      day.profiles = [];
    });
    await page.goto('/');
    const empty = page.getByRole('region', { name: 'Tuần không có liều' });
    await expect(empty.getByRole('heading')).toHaveText(
      role === 'main' ? 'Tuần này cả nhà không có liều thuốc nào' : 'Tuần này bạn không có liều thuốc nào',
    );
    if (role === 'main') {
      const trigger = empty.getByRole('button', { name: 'Cài đặt nhắc thuốc' });
      await expect(trigger).toBeVisible();
      await trigger.click();
      await expect(page.getByRole('dialog', { name: 'Chọn hồ sơ cài đặt nhắc thuốc' })).toBeVisible();
    } else {
      await expect(empty.getByRole('link', { name: 'Cài đặt nhắc thuốc' })).toHaveAttribute(
        'href',
        '/my-profile',
      );
    }
    await expect(page.getByRole('button', { name: 'Đã dùng', exact: true })).toHaveCount(0);
  });
}
