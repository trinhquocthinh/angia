import { expect, test } from '@playwright/test';
import { householdHomeFixture } from './householdHomeFixture.js';
import { householdDirectoryProfile } from './householdDirectoryProfile.js';

export const householdMembersDirectoryCases = [320, 390, 640, 1280].map((width) => () => {
  test(`Danh bạ gia đình thống nhất tại ${width}px: nhóm, hành động và vùng chạm`, async ({ page }) => {
    const state = await householdHomeFixture(page);
    state.membersState.household.profiles = [householdDirectoryProfile];
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/family/home');
    const directory = page.locator('.household-members-directory');
    await expect(directory.getByRole('heading', { name: 'Thành viên có tài khoản' })).toBeVisible();
    await expect(directory.getByText('3 người', { exact: true })).toBeVisible();
    await expect(directory.getByText('1 hồ sơ', { exact: true })).toBeVisible();
    await expect(directory.getByText('Chạm để xem & sửa quyền')).toHaveCount(0);
    await expect(directory.getByText('Chưa liên kết tài khoản', { exact: true })).toHaveCount(0);
    const owner = directory.locator('li', { hasText: 'Ba Minh' });
    await expect(owner).toContainText('(Bạn)');
    await expect(owner.getByRole('button')).toHaveCount(0);
    const edit = directory.getByRole('button', { name: 'Sửa quyền cho Mẹ Hoa' });
    const role = directory.locator('li', { hasText: 'Mẹ Hoa' }).locator('.household-member-role-badge');
    if (width < 640) {
      const roleBox = (await role.boundingBox())!;
      const editBox = (await edit.boundingBox())!;
      // Mobile: chỉ còn mũi tên bên phải, không chồng lên nhãn vai trò; vùng chạm ≥44px.
      expect(editBox.x).toBeGreaterThanOrEqual(roleBox.x + roleBox.width);
      expect(editBox.width).toBeGreaterThanOrEqual(44);
    }
    for (const target of await directory.locator('a, button').all()) {
      expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    const profile = directory.locator('.household-unlinked-profile');
    await expect(profile.getByRole('link', { name: 'Xem hồ sơ Bé An' })).toHaveAttribute(
      'href',
      '/profiles/unlinked',
    );
    const invite = profile.getByRole('button', { name: 'Mời liên kết tài khoản cho Bé An' });
    if (width < 640) {
      const viewBox = (await profile.getByRole('link').boundingBox())!;
      const inviteBox = (await invite.boundingBox())!;
      expect(Math.abs(viewBox.width - inviteBox.width)).toBeLessThan(1);
    }
    expect(await directory.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await invite.click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});
