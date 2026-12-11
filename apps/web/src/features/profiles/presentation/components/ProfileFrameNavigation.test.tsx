import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ThemeProvider } from '@src/shared/theme/ThemeProvider';
import { TextSizeProvider } from '@src/shared/accessibility/TextSizeProvider';
import { ProfileFrame } from './ProfileFrame';
import { AccountMenuDestinations } from './AccountMenuDestinations';
import { AccountMenuPanel } from './AccountMenuPanel';
import type { ProfileSession } from '../../application/ports';

const state = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ pathname: state.pathname }),
  useNavigate: () => vi.fn(),
  Link: ({
    to,
    activeOptions: _options,
    activeProps: _active,
    inactiveProps: _idle,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    activeOptions?: unknown;
    activeProps?: unknown;
    inactiveProps?: unknown;
  }) => <a {...props} href={to} />,
}));
const session: ProfileSession = {
  account: { id: 'account', displayName: 'Lan', isSystemAdmin: false, healthProfileId: null },
  family: null,
  role: null,
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};
function render(current: ProfileSession, path: string) {
  state.pathname = path;
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <ProfileFrame
        session={current}
        profiles={[]}
        logout={{ isPending: false, isError: false, mutate: vi.fn() }}
      >
        Nội dung
      </ProfileFrame>
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}
it('TC-767: chưa có nhà không hiện search hoặc điều hướng chính', () => {
  const html = render(session, '/waiting');
  expect(html).not.toContain('Điều hướng chính');
  expect(html).not.toContain('Tìm hồ sơ thành viên');
  expect(html).not.toContain('profile-topbar-add');
  expect(html).toContain('aria-label="Tài khoản"');
  expect(html).not.toContain('account-menu-trigger-name');
  expect(html).not.toContain('Chưa có nhà');
});
it.each(['main', 'member'] as const)('TC-767: đã có nhà giữ điều hướng cho vai trò %s', (role) => {
  const html = render(
    {
      ...session,
      role,
      family: { id: 'family', name: 'Nhà Lan', isOwner: false },
      account: { ...session.account, healthProfileId: role === 'member' ? 'profile' : null },
    },
    '/',
  );
  expect(html).toContain('Điều hướng chính');
  if (role === 'main') {
    expect(html).toMatch(/class="profile-topbar-add[^"]*"[^>]*href="\/upload"[^>]*>[\s\S]*?Thêm đơn/);
  } else {
    expect(html).not.toContain('profile-topbar-add');
  }
});
it('TC-767: member chưa liên kết có ba mục điều hướng và không tìm hồ sơ', () => {
  const html = render(
    { ...session, role: 'member', family: { id: 'family', name: 'Nhà Lan', isOwner: false } },
    '/',
  );
  expect(html).toContain('Điều hướng chính');
  expect(html).toContain('href="/family/home"');
  expect(html).toContain('href="/me/medications"');
  expect(html).not.toContain('href="/review"');
  expect(html).not.toContain('Tìm hồ sơ thành viên');
});
it('TC-767: trang admin không hiện ba tab dù admin đang có nhà', () => {
  const html = render(
    {
      ...session,
      role: 'main',
      family: { id: 'family', name: 'Nhà Lan', isOwner: false },
      account: { ...session.account, isSystemAdmin: true },
    },
    '/admin',
  );
  expect(html).not.toContain('Điều hướng chính');
});
it('TC-767: menu chỉ có một mục hồ sơ và bỏ cài đặt gia đình', () => {
  const html = renderToStaticMarkup(
    <ThemeProvider>
      <AccountMenuPanel
        session={{ ...session, account: { ...session.account, healthProfileId: 'profile' } }}
        pending={false}
        error={false}
        onLogout={vi.fn()}
      />
    </ThemeProvider>,
  );
  expect(html.match(/href="\/me\/medications"/g)).toHaveLength(1);
  expect(html).toContain('href="/me/medications"');
  expect(html).toContain('Quản lý tài khoản');
  expect(html).toContain('href="/account"');
  expect(html.indexOf('Quản lý tài khoản')).toBeLessThan(html.indexOf('Đăng xuất'));
  expect(html).not.toContain('Hồ sơ cá nhân');
  expect(html).not.toContain('Cài đặt gia đình');
  expect(html).not.toContain('Nền giao diện');
  expect(html).not.toContain('type="radio"');
});
it('TC-925: menu tài khoản luôn có mục Quản lý tài khoản trước Đăng xuất dù chưa có nhà', () => {
  const html = renderToStaticMarkup(
    <ThemeProvider>
      <AccountMenuPanel session={session} pending={false} error={false} onLogout={vi.fn()} />
    </ThemeProvider>,
  );
  expect(html).toContain('Chưa có nhà');
  expect(html).toContain('Quản lý tài khoản');
  expect(html).toContain('href="/account"');
  expect(html.indexOf('Quản lý tài khoản')).toBeLessThan(html.indexOf('Đăng xuất'));
});
it('menu tài khoản không lặp công tắc Chữ to (đã đưa vào Quản lý tài khoản) và chủ hộ mở thẳng /profiles/$profileId', () => {
  const html = renderToStaticMarkup(
    <TextSizeProvider>
      <ThemeProvider>
        <AccountMenuPanel
          session={{
            ...session,
            role: 'main',
            family: { id: 'family', name: 'Nhà Lan', isOwner: true },
            account: { ...session.account, healthProfileId: 'profile-1' },
          }}
          showHouseholdLink={false}
          pending={false}
          error={false}
          onLogout={vi.fn()}
        />
      </ThemeProvider>
    </TextSizeProvider>,
  );
  expect(html).not.toContain('Nhà của tôi');
  expect(html).not.toContain('Chữ to · Người lớn tuổi');
  expect(html).not.toContain('role="switch"');
  expect(html).toContain('href="/account"');
  expect(html).toContain('href="/profiles/$profileId"');
});

it('desktop: header có combobox tìm kiếm kiêm lối tắt mục chính và không còn sidebar', () => {
  const html = render(
    { ...session, role: 'main', family: { id: 'family', name: 'Nhà Lan', isOwner: true } },
    '/',
  );
  const header = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
  expect(header).toContain('role="combobox"');
  expect(header).toContain('aria-label="Tìm hồ sơ thành viên"');
  expect(header).toContain('4 mục');
  expect(header).toContain('aria-label="Tài khoản"');
  expect(header).toContain('account-menu-trigger-avatar');
  expect(header).toContain('account-menu-trigger-chevron');
  expect(header).not.toContain('account-menu-trigger-name');
  expect(header).not.toContain('Quản trị gia đình');
  expect(header).not.toContain('<details');
  expect(header).not.toContain('Điều hướng chính');
  expect(html).not.toContain('role-navigation-sidebar');
  expect(html).not.toContain('desktop-side-nav');
});
it('khối danh tính menu xếp dọc tên, email và pill vai trò không chấm', () => {
  const html = renderToStaticMarkup(
    <ThemeProvider>
      <AccountMenuPanel
        session={{
          ...session,
          role: 'main',
          account: { ...session.account, displayName: 'Nguyễn Văn An (Mẫu A)' },
          emailStatus: { email: 'fake.a.owner@angen.vn', emailVerified: true, pendingEmail: null },
        }}
        pending={false}
        error={false}
        onLogout={vi.fn()}
      />
    </ThemeProvider>,
  );
  expect(html).toMatch(
    /<div class="account-menu-person"><strong>Nguyễn Văn An \(Mẫu A\)<\/strong><span class="account-menu-email"[^>]*>fake\.a\.owner@angen\.vn<\/span><span class="account-menu-role">Quản trị gia đình<\/span><\/div>/,
  );
  expect(html).not.toMatch(/<span class="account-menu-role"><i/);
});
it.each([true, false])(
  'menu tài khoản chỉ hiện Nhà của tôi khi showHouseholdLink=%s',
  (showHouseholdLink) => {
    const html = renderToStaticMarkup(
      <AccountMenuDestinations
        session={{ ...session, role: 'main', family: { id: 'family', name: 'Nhà Lan', isOwner: true } }}
        showHouseholdLink={showHouseholdLink}
      />,
    );
    expect(html.includes('Nhà của tôi')).toBe(showHouseholdLink);
  },
);
it('thành viên: Nhà của tôi trong menu chỉ dành cho desktop vì không có bảng đi nhanh', () => {
  const html = renderToStaticMarkup(
    <AccountMenuDestinations
      session={{ ...session, role: 'member', family: { id: 'family', name: 'Nhà Lan', isOwner: false } }}
      showHouseholdLink="desktop"
    />,
  );
  expect(html).toContain('Nhà của tôi');
  expect(html).toContain('account-menu-desktop-only');
});
