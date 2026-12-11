import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { MobileBottomNav } from './MobileBottomNav';

// Cố định ngoài mùa Noel để test không phụ thuộc ngày chạy.
vi.mock('@src/shared/seasonal/useChristmasSeason', () => ({ useChristmasSeason: () => false }));

const location = vi.hoisted(() => ({ pathname: '/', search: {} as { view?: string } }));
vi.mock('@tanstack/react-router', () => ({
  useLocation: () => location,
  Link: ({
    to,
    search,
    activeOptions: _options,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    search?: { view?: string };
    activeOptions?: unknown;
  }) => <a {...props} href={to + (search?.view ? '?view=' + search.view : '')} />,
}));

it('E30-S1-T1: main có bốn mục kèm nút dấu cộng thêm đơn thuốc ở chính giữa', () => {
  const html = renderToStaticMarkup(<MobileBottomNav pendingCount={7} />);
  expect(html.match(/<a /g)).toHaveLength(5);
  for (const label of ['Liều tuần', 'Hồ sơ', 'Chờ duyệt', 'Nhà']) expect(html).toContain(label);
  expect(html).toContain('href="/profiles"');
  expect(html).toContain('href="/upload"');
  expect(html).toContain('aria-label="Thêm đơn thuốc"');
  expect(html).not.toContain('role-navigation-add-label');
  expect(html).toContain('href="/review"');
  expect(html).toContain('href="/family/home"');
  expect(html).toContain('7 giấy tờ chờ duyệt');
  expect(renderToStaticMarkup(<MobileBottomNav pendingCount={0} />)).not.toContain('giấy tờ chờ duyệt');
  const hrefs = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((match) => match[1]);
  expect(hrefs).toEqual(['/', '/profiles', '/upload', '/review', '/family/home']);
});

it('E30-S1-T1: thành viên có đúng ba mục và không lộ hàng chờ hay nút thêm đơn', () => {
  const html = renderToStaticMarkup(<MobileBottomNav personal pendingCount={7} />);
  expect(html.match(/<a /g)).toHaveLength(3);
  expect(html).toContain('href="/me/week"');
  expect(html).toContain('href="/me/medications"');
  expect(html).toContain('href="/family/home"');
  expect(html).not.toContain('href="/upload"');
  expect(html).not.toContain('href="/review"');
  expect(html).not.toContain('giấy tờ chờ duyệt');
});

it.each([
  ['/', undefined, 'Liều tuần'],
  ['/profiles', undefined, 'Hồ sơ'],
  ['/profiles/person/medications', undefined, 'Hồ sơ'],
  ['/upload', undefined, 'Thêm đơn thuốc'],
  ['/review/document', undefined, 'Chờ duyệt'],
  ['/family/home', undefined, 'Nhà'],
  ['/account/change-password', undefined, 'Nhà'],
])('E30-S1-T1: %s chọn duy nhất mục %s %s', (pathname, view, label) => {
  location.pathname = pathname;
  location.search = view ? { view } : {};
  const html = renderToStaticMarkup(<MobileBottomNav />);
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html.match(/<a[^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>/)?.[0]).toContain(label);
});

it('ẩn mục Liều tuần khi chưa có đơn thuốc, vẫn có nút thêm đơn và icon 3D đất sét đồng bộ', () => {
  location.pathname = '/';
  location.search = {};
  const html = renderToStaticMarkup(<MobileBottomNav showToday={false} />);
  expect(html).not.toContain('Liều tuần');
  expect(html.match(/<a /g)).toHaveLength(4);
  expect(html).toContain('href="/upload"');
  expect(html).toContain('/icons/mobile-nav-profiles-3d.png');
  expect(html).toContain('/icons/mobile-nav-documents-3d.png');
  expect(html).toContain('/icons/mobile-nav-household-3d.png');
  expect(html.match(/<a[^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>/)?.[0]).toContain('Hồ sơ');
});
