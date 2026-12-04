import { expect, test } from '@playwright/test';
import { checkAccountLayout } from './accountChecks.js';
import { accountFixture, currentLegal } from './accountFixture.js';

export function accountLegalReaderCases(theme: string) {
  test(`TC-752: đọc công khai Điều khoản và Chính sách v1.1 tại /legal-view — ${theme}`, async ({ page }) => {
    const state = await accountFixture(page);
    state.legal = {
      terms: { ...currentLegal.terms, version: '1.1', url: '/legal/terms-v1-1.md' },
      privacy: { ...currentLegal.privacy, version: '1.1', url: '/legal/privacy-v1-1.md' },
    };

    await page.goto('/legal-view?file=terms-v1-1.md');
    await expect(page.getByRole('heading', { level: 1, name: 'ĐIỀU KHOẢN SỬ DỤNG AN GEN' })).toBeVisible();
    await expect(page.getByText('Phiên bản: 1.1')).toBeVisible();
    await expect(page.getByText('Ngày có hiệu lực: 04-12-2026')).toBeVisible();
    await expect(page.getByRole('link', { name: 'hotro@angen.famizi.vn' }).first()).toHaveAttribute(
      'href',
      'mailto:hotro@angen.famizi.vn',
    );
    await expect(page.getByRole('link', { name: 'Mở bản PDF' })).toHaveAttribute(
      'href',
      '/legal-pdf/terms-v1-1.pdf',
    );
    await expect(page.getByRole('link', { name: 'Tải PDF' })).toHaveAttribute(
      'download',
      'dieu-khoan-su-dung-an-gen-v1.1.pdf',
    );
    await expect(page.getByRole('button', { name: 'In văn bản' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Bản gốc (.md)' })).toHaveAttribute(
      'href',
      '/legal/terms-v1-1.md',
    );
    await checkAccountLayout(page);

    await page.getByRole('link', { name: 'Chính sách quyền riêng tư', exact: true }).click();
    await expect(page).toHaveURL(/\/legal-view\?file=privacy-v1-1\.md$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GEN' }),
    ).toBeVisible();
    await expect(page.locator('article table')).toHaveCount(4);
    await expect(page.getByRole('link', { name: 'hotro@angen.famizi.vn' }).first()).toHaveAttribute(
      'href',
      'mailto:hotro@angen.famizi.vn',
    );
    await expect(page.getByRole('link', { name: 'Mở bản PDF' })).toHaveAttribute(
      'href',
      '/legal-pdf/privacy-v1-1.pdf',
    );
    await expect(page.getByRole('link', { name: 'Tải PDF' })).toHaveAttribute(
      'download',
      'chinh-sach-quyen-rieng-tu-an-gen-v1.1.pdf',
    );
    await checkAccountLayout(page);
  });
}
