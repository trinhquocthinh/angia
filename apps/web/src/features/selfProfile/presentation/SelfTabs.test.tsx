import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SelfTabs } from './SelfTabs';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    'aria-current': ariaCurrent,
  }: {
    children: ReactNode;
    'aria-current'?: 'page' | undefined;
  }) => <a aria-current={ariaCurrent}>{children}</a>,
}));

describe('thanh tab Hồ sơ của tôi', () => {
  it('hiển thị các mục chính không có icon và gom mục phụ vào Thêm', () => {
    const html = renderToStaticMarkup(<SelfTabs active="today" showsVitals />);
    const primary = html.split('<details')[0];
    expect(primary).toContain('Sức khỏe');
    expect(primary).toContain('Thuốc');
    expect(primary).toContain('Tái khám');
    expect(primary).not.toContain('Đau nhức');
    expect(html).toContain('>Thêm<');
    expect(html).not.toContain('<img');
    expect(html).toContain('aria-current="page"');
  });

  it('hiện tên mục phụ đang mở trên nút và đánh dấu link tương ứng', () => {
    const html = renderToStaticMarkup(<SelfTabs active="pain" showsVitals />);
    expect(html).toMatch(/<summary[^>]*data-active="true"[^>]*>Đau nhức</);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>Đau nhức</);
  });

  it('đưa Nhiệt độ lên tab chính khi không hiện số đo', () => {
    const html = renderToStaticMarkup(<SelfTabs active="today" showsVitals={false} />);
    expect(html.split('<details')[0]).toContain('Nhiệt độ');
    expect(html).not.toContain('Sức khỏe');
    expect(html.match(/Nhiệt độ/g)).toHaveLength(1);
  });
});
