import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { unlinkedProfiles as profiles } from './unlinkedProfiles.testFixture';
import { HouseholdMembersSection } from './HouseholdMembersSection';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: { profileId: string } }) => (
    <a href={to.replace('$profileId', params?.profileId ?? '')}>{children}</a>
  ),
}));

const members = [
  { accountId: 'owner-1', displayName: 'Ba Minh', role: 'main' as const, isOwner: true, isSelf: true },
  { accountId: 'main-tuan', displayName: 'Anh Tuấn', role: 'main' as const, isOwner: false, isSelf: false },
  { accountId: 'member-hoa', displayName: 'Mẹ Hoa', role: 'member' as const, isOwner: false, isSelf: false },
];

it('E28-S3-T3: danh sách thành viên chiếm toàn chiều rộng, không có rail phải hay dialog khi chưa chọn ai', () => {
  const html = renderToStaticMarkup(
    <HouseholdMembersSection
      members={members}
      viewerRole="main"
      csrfToken="csrf"
      onReload={async () => undefined}
    />,
  );

  expect(html).toContain('household-members-directory');
  expect(html).not.toContain('household-members-directory-split');
  expect(html).not.toContain('household-members-detail-rail');
  expect(html).not.toContain('<dialog');
  expect(html).not.toContain('Chạm để xem &amp; sửa quyền');
  expect(html).toContain('Chọn thành viên đã có tài khoản để xem và điều chỉnh quyền trong nhà.');
  expect(html).toContain('Thành viên có tài khoản');
  expect(html).toContain('3 người');
});

it('SPEC-066: thành viên thường không thấy gợi ý sửa quyền, không có nút chọn hàng hay dialog chỉnh sửa', () => {
  const html = renderToStaticMarkup(
    <HouseholdMembersSection
      members={members}
      viewerRole="member"
      csrfToken="csrf"
      onReload={async () => undefined}
    />,
  );

  expect(html).not.toContain('household-members-directory-split');
  expect(html).not.toContain('Chạm để xem &amp; sửa quyền');
  expect(html).not.toContain('<dialog');
  expect(html).not.toContain('<button');
  expect(html).not.toContain('Chọn thành viên đã có tài khoản');
});

it('BR-005: người quản lý thấy hồ sơ chưa liên kết và không còn thông báo chỉ có mình bạn', () => {
  const html = renderToStaticMarkup(
    <HouseholdMembersSection
      members={[members[0]!]}
      profiles={[
        ...profiles,
        { ...profiles[0]!, id: 'linked', displayName: 'Đã liên kết', hasLinkedAccount: true },
      ]}
      viewerRole="main"
      csrfToken="csrf"
      onReload={async () => undefined}
      onLinkProfile={vi.fn()}
    />,
  );
  expect(html).toContain('Hồ sơ chưa liên kết tài khoản');
  expect(html).toContain('Bé An');
  expect(html).not.toContain('>Chưa liên kết tài khoản<');
  expect(html).toContain('1 hồ sơ');
  expect(html).toContain('Các hồ sơ đang được quản lý hộ trong nhà, chưa gắn tài khoản đăng nhập riêng.');
  expect(html).toContain('Xem hồ sơ');
  expect(html).toContain('href="/profiles/unlinked"');
  expect(html).toContain('Mời liên kết');
  expect(html).not.toContain('Đã liên kết');
  expect(html).not.toContain('Mới có mình bạn');
  expect(html).not.toContain('/stitch/family.svg');
});

it('BR-005: thành viên không thấy hồ sơ chưa liên kết dù dữ liệu được truyền vào', () => {
  const html = renderToStaticMarkup(
    <HouseholdMembersSection
      members={members}
      profiles={profiles}
      viewerRole="member"
      csrfToken="csrf"
      onReload={async () => undefined}
      onLinkProfile={vi.fn()}
    />,
  );
  expect(html).not.toContain('Bé An');
  expect(html).not.toContain('Hồ sơ chưa liên kết tài khoản');
  expect(html).not.toContain('Mời liên kết');
});
