import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ProfileFooter } from './ProfileFooter';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, ...props }: ComponentProps<'a'> & { to: string }) => <a {...props} href={to} />,
}));

describe('ProfileFooter', () => {
  it('hiển thị hai ô liên kết /help và /support cùng icon SVG từ mockup, không còn Sắp ra mắt', () => {
    const html = renderToStaticMarkup(<ProfileFooter />);
    const year = new Date().getFullYear();

    expect(html).toContain('href="/help"');
    expect(html).toContain('Hướng dẫn sử dụng');
    expect(html).toContain('href="/support"');
    expect(html).toContain('Trung tâm trợ giúp');
    expect(html).toContain('/images/help-center/book-open.svg');
    expect(html).toContain('/images/help-center/help-circle.svg');
    expect(html).toContain('/images/help-center/arrow-up-right.svg');
    expect(html).toContain(`AN GEN © ${year}`);
    expect(html).toContain('Sổ tay sức khỏe gia đình. Bảo lưu mọi quyền.');
    expect(html).not.toContain('Sắp ra mắt');
    expect(html).not.toContain('profile-footer-separator');
    expect(html).not.toContain('aria-disabled');
  });
});
