import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { navigationItems } from '@src/shared/layout/navigationItems';
import { MobileBottomNav } from './MobileBottomNav';

vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ pathname: '/', search: {} }),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

describe('Design §11.5: điều hướng theo quyền', () => {
  it('di động: khung cá nhân có Liều tuần, Hồ sơ của tôi và Nhà', () => {
    const html = renderToStaticMarkup(<MobileBottomNav personal />);
    expect(html).toContain('/me/week');
    expect(html).toContain('/me/medications');
    expect(html).toContain('/family/home');
    expect(html.match(/<a /g)).toHaveLength(3);
    expect(html).not.toContain('/upload');
    expect(html).not.toContain('/review');
  });

  it('di động: khung gia đình có bốn mục kèm nút thêm đơn thuốc ở giữa', () => {
    const html = renderToStaticMarkup(<MobileBottomNav />);
    expect(html).toContain('/family/home');
    expect(html).toContain('Hồ sơ');
    expect(html).toContain('/upload');
    expect(html).toContain('/review');
    expect(html).not.toContain('/me/medications');
    expect(html.match(/<a /g)).toHaveLength(5);
  });

  it('nhãn desktop của bốn mục gia đình và ba mục cá nhân rõ nghĩa', () => {
    expect(navigationItems(false).map((item) => item.desktopLabel)).toEqual([
      'Liều trong tuần',
      'Hồ sơ gia đình',
      'Giấy tờ chờ duyệt',
      'Nhà của tôi',
    ]);
    expect(navigationItems(true).map((item) => item.desktopLabel)).toEqual([
      'Liều trong tuần',
      'Hồ sơ của tôi',
      'Nhà của tôi',
    ]);
  });
});
