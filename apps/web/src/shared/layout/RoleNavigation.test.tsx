import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { RoleNavigation } from './RoleNavigation';

// Mặc định ngoài mùa Noel để test không phụ thuộc ngày chạy.
const season = vi.hoisted(() => ({ noel: false }));
vi.mock('@src/shared/seasonal/useChristmasSeason', () => ({ useChristmasSeason: () => season.noel }));

vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ pathname: '/review', search: {} }),
  Link: ({
    to,
    search: _search,
    activeOptions: _options,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    search?: unknown;
    activeOptions?: unknown;
  }) => <a {...props} href={to} />,
}));

it('điều hướng responsive giữ icon PNG, nhãn Chờ duyệt, số chờ duyệt và nút dấu cộng không kèm chữ', () => {
  const html = renderToStaticMarkup(<RoleNavigation pendingCount={4} />);
  expect(html).toContain('>Chờ duyệt</span>');
  expect(html).not.toContain('>Thêm đơn</span>');
  expect(html).toContain('4 giấy tờ chờ duyệt');
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  for (const name of ['today', 'profiles', 'documents', 'household']) {
    expect(html).toContain(`/icons/mobile-nav-${name}-3d.png`);
  }
  expect(html).not.toContain('seasonal-snow-edge-bottom-nav');
  expect(html).not.toContain('seasonal-tab-snow-cap');
});

it('mùa Noel (01/12 đến 26/12) đổi sang bộ icon Noel, thêm viền tuyết đọng và giữ nguyên nhãn', () => {
  season.noel = true;
  const html = renderToStaticMarkup(<RoleNavigation />);
  season.noel = false;
  for (const name of ['today', 'profiles', 'documents', 'household', 'add']) {
    expect(html).toContain(`/images/seasonal/noel/${name}.svg`);
  }
  expect(html).toContain('seasonal-snow-edge-bottom-nav');
  expect(html).toContain('seasonal-tab-snow-cap');
  expect(html).not.toContain('>Thêm đơn</span>');
});
