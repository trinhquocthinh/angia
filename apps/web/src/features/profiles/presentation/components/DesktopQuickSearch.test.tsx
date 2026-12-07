import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { navigationItems } from '@src/shared/layout/navigationItems';
import { filterByName } from '@src/shared/utils/text/filterByName';
import type { HealthProfile } from '../../application/ports';
import { DesktopQuickSearch } from './DesktopQuickSearch';
import { DesktopQuickSearchPanel } from './DesktopQuickSearchPanel';

const season = vi.hoisted(() => ({ noel: false }));
vi.mock('@src/shared/seasonal/useChristmasSeason', () => ({ useChristmasSeason: () => season.noel }));

vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ pathname: '/', search: {} }),
  useNavigate: () => vi.fn(),
  Link: ({
    to,
    params,
    search,
    activeOptions: _options,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    params?: { profileId?: string };
    search?: { view?: string };
    activeOptions?: unknown;
  }) => {
    const base = params?.profileId ? to.replace('$profileId', params.profileId) : to;
    const query = search?.view ? `?view=${search.view}` : '';
    return <a {...props} href={`${base}${query}`} />;
  },
}));

const sampleProfiles: HealthProfile[] = [
  { id: 'p1', displayName: 'Nguyễn Văn An', birthYear: 1985 } as HealthProfile,
  { id: 'p2', displayName: 'Trần Thị Bình', birthYear: 1987 } as HealthProfile,
  { id: 'p3', displayName: 'Ông Nguyễn Văn Cả', birthYear: 1954 } as HealthProfile,
  { id: 'p4', displayName: 'Bé Minh Khang', birthYear: 2018 } as HealthProfile,
  { id: 'p5', displayName: 'Bà Trần Thị Hòa', birthYear: null } as HealthProfile,
];

describe('DesktopQuickSearch', () => {
  it('hiển thị combobox, số mục thực tế và chấm cam chờ duyệt khi lớn hơn 0', () => {
    const withPending = renderToStaticMarkup(
      <DesktopQuickSearch profiles={sampleProfiles} pendingCount={2} showToday />,
    );
    expect(withPending).toContain('role="combobox"');
    expect(withPending).toContain('aria-label="Tìm hồ sơ thành viên"');
    expect(withPending).toContain('placeholder="Tìm kiếm hồ sơ thành viên…"');
    expect(withPending).toContain('4 mục');
    expect(withPending).toContain('quick-search-warn-dot');
    expect(withPending).toContain('2 giấy tờ chờ duyệt');

    const withoutPending = renderToStaticMarkup(
      <DesktopQuickSearch profiles={sampleProfiles} pendingCount={0} showToday={false} />,
    );
    expect(withoutPending).toContain('3 mục');
    expect(withoutPending).not.toContain('quick-search-warn-dot');
  });

  it('bảng mở chưa gõ hiện đủ 4 thẻ, badge số hồ sơ, badge chờ duyệt và tối đa 4 hồ sơ đầu', () => {
    const html = renderToStaticMarkup(
      <DesktopQuickSearchPanel
        panelId="panel"
        listId="list"
        items={navigationItems(false, { showToday: true })}
        activeId="today"
        profiles={sampleProfiles}
        totalProfiles={sampleProfiles.length}
        pendingCount={2}
        filtering={false}
        activeIndex={0}
        onSelectProfile={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(html).toContain('Đi nhanh tới 4 mục chính');
    expect(html).toContain('Chọn mục hoặc gõ từ khóa để lọc');
    expect(html).toContain('Liều trong tuần');
    expect(html).toContain('Đang mở');
    expect(html).toContain('Hồ sơ gia đình');
    expect(html).toContain('5 hồ sơ');
    expect(html).toContain('Giấy tờ chờ duyệt');
    expect(html).toContain('data-attention="true"');
    expect(html).toContain('2 giấy tờ chờ duyệt');
    expect(html).toContain('Nhà của tôi');
    expect(html).toContain('Hồ sơ trong nhà');
    expect(html).toContain('href="/profiles/p1"');
    expect(html).toContain('Năm sinh 1985');
    expect(html).toContain('href="/profiles/p4"');
    expect(html).not.toContain('href="/profiles/p5"');
  });

  it('khi gõ từ khóa thì ẩn lưới 4 mục và chỉ hiện kết quả lọc hồ sơ theo tên', () => {
    const matched = filterByName(sampleProfiles, 'khang', (profile) => profile.displayName);
    const html = renderToStaticMarkup(
      <DesktopQuickSearchPanel
        panelId="panel"
        listId="list"
        items={navigationItems(false, { showToday: true })}
        activeId="today"
        profiles={matched}
        totalProfiles={sampleProfiles.length}
        pendingCount={2}
        filtering
        activeIndex={0}
        onSelectProfile={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(html).not.toContain('Đi nhanh tới');
    expect(html).not.toContain('Giấy tờ chờ duyệt');
    expect(html).toContain('role="listbox"');
    expect(html).toContain('Bé Minh Khang');
    expect(html).toContain('Năm sinh 2018');
    expect(html).toContain('aria-selected="true"');
  });

  it('khi lọc không có hồ sơ khớp thì hiển thị thông báo rỗng', () => {
    const html = renderToStaticMarkup(
      <DesktopQuickSearchPanel
        panelId="panel"
        listId="list"
        items={navigationItems(false, { showToday: true })}
        activeId="today"
        profiles={[]}
        totalProfiles={sampleProfiles.length}
        pendingCount={0}
        filtering
        activeIndex={0}
        onSelectProfile={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(html).not.toContain('Đi nhanh tới');
    expect(html).toContain('Không có hồ sơ trùng tên.');
  });
});
