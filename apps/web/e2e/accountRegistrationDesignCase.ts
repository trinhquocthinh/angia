import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { accountFixture } from './accountFixture.js';
import { byLabel } from './accountChecks.js';

async function layoutSignature(page: Page) {
  await page.locator('.login-screen').waitFor();
  return page.evaluate(() => ({
    background: getComputedStyle(document.querySelector('.login-screen')!).backgroundColor,
    brand: (() => {
      const brand = document.querySelector('.login-brand-panel')?.cloneNode(true) as HTMLElement | undefined;
      // Nội dung thương hiệu không bao gồm tên glyph hoặc SVG trang trí.
      brand?.querySelectorAll('[aria-hidden="true"], svg').forEach((element) => element.remove());
      return brand?.textContent;
    })(),
  }));
}

export function accountRegistrationDesignCase(theme: string) {
  test(`đăng ký giữ layout login và liên kết pháp lý rõ ràng — ${theme}`, async ({ page }) => {
    await accountFixture(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/login');
    const login = await layoutSignature(page);
    await page.goto('/register');
    expect(await layoutSignature(page)).toEqual(login);
    await expect(page.getByRole('region')).toHaveAttribute('aria-labelledby', 'register-title');
    for (const name of ['Điều khoản sử dụng', 'Chính sách quyền riêng tư']) {
      const link = page.getByRole('link', { name, exact: true });
      await expect(link).toBeVisible();
      expect(await link.evaluate((element) => getComputedStyle(element).textDecorationLine)).toContain(
        'underline',
      );
      await expect(link).toHaveAttribute('target', '_blank');
    }
    await byLabel(page, 'Mật khẩu').fill('Abcd123!');
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '4');
    await byLabel(page, 'Mật khẩu').fill('abcdefgh');
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuetext', 'Yếu');
    const submit = page.getByRole('button', { name: 'Tạo tài khoản', exact: true });
    // Nút chỉ bật sau khi bằng chứng đăng ký tính xong (WebKit chậm hơn).
    await expect(submit).toBeEnabled();
    // Ripple chỉ tồn tại ~200ms; ghi nhận bằng MutationObserver để không lỡ khung hình.
    await page.evaluate(() => {
      const w = window as unknown as { rippleSeen: boolean };
      w.rippleSeen = false;
      new MutationObserver(() => {
        if (document.querySelector('.login-button-ripple')) w.rippleSeen = true;
      }).observe(document.body, { subtree: true, childList: true });
    });
    await submit.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 100, clientY: 100 });
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { rippleSeen: boolean }).rippleSeen))
      .toBe(true);
    await expect(page.locator('.login-button-ripple')).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await submit.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 100, clientY: 100 });
    await expect(page.locator('.login-button-ripple')).toHaveCount(0);
    if (page.viewportSize()!.width < 1024) {
      await expect(page.locator('.login-desktop-features')).toBeHidden();
    }
  });
}
