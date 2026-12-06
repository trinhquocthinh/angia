import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { HouseholdMemberRow } from './HouseholdMemberRow';

it('SPEC-066: hàng Chủ hộ và hàng Bạn không chọn được, không có icon trang trí hay nút bấm', () => {
  const html = renderToStaticMarkup(
    <ul>
      <HouseholdMemberRow
        member={{ accountId: 'owner-1', displayName: 'Ba Minh', role: 'main', isOwner: true, isSelf: false }}
        viewerRole="main"
        selected={false}
        onSelect={vi.fn()}
      />
      <HouseholdMemberRow
        member={{ accountId: 'self-1', displayName: 'Lan', role: 'main', isOwner: false, isSelf: true }}
        viewerRole="main"
        selected={false}
        onSelect={vi.fn()}
      />
    </ul>,
  );

  expect(html).not.toContain('<button');
  expect(html).not.toContain('Sửa quyền');
  expect(html).not.toContain('Tài khoản của bạn');
  expect(html).not.toContain('member-protected.svg');
  expect(html).not.toContain('role-owner.svg');
  expect(html).not.toContain('member-lock.svg');
  expect(html).not.toContain('role-main.svg');
  expect(html).toContain('>(Bạn)<');
});

it('E28-S3-T2b: hàng thành viên quản lý được là nút có aria-pressed và hành động Sửa quyền khi được chọn', () => {
  const html = renderToStaticMarkup(
    <ul>
      <HouseholdMemberRow
        member={{ accountId: 'hoa', displayName: 'Mẹ Hoa', role: 'member', isOwner: false, isSelf: false }}
        viewerRole="main"
        selected={true}
        onSelect={vi.fn()}
      />
    </ul>,
  );

  expect(html).toContain('<button');
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain('Sửa quyền');
  expect(html).not.toContain('Đang chọn');
  expect(html).not.toContain('/images/household/stitch/member-chevron.svg');
  expect(html).toContain('<svg');
  expect(html).not.toContain('material-symbols');
});

it('SPEC-066: người xem là thành viên thường không thấy nút bấm trên bất kỳ hàng nào', () => {
  const html = renderToStaticMarkup(
    <ul>
      <HouseholdMemberRow
        member={{ accountId: 'tuan', displayName: 'Anh Tuấn', role: 'main', isOwner: false, isSelf: false }}
        viewerRole="member"
        selected={false}
        onSelect={vi.fn()}
      />
    </ul>,
  );

  expect(html).not.toContain('<button');
  expect(html).not.toContain('Sửa quyền');
  expect(html).not.toContain('Tài khoản của bạn');
  expect(html).toContain('Đồng quản lý');
});
