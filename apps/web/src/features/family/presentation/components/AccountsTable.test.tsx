import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AccountsTable } from './AccountsTable';
import { AdminHeading } from './AdminHeading';

const accounts = [
  { id: 'a', displayName: 'An', isSystemAdmin: false, familyId: null, role: null },
  { id: 'b', displayName: 'Bình', isSystemAdmin: true, familyId: 'f', role: 'main' as const },
];
const families = [{ id: 'f', name: 'Nhà An', createdAt: '2026-10-05T00:00:00Z' }];

describe('TC-936: giao diện /admin chỉ đọc danh sách, không render nút thao tác nhóm cũ', () => {
  it('TC-936: bảng tài khoản hiển thị thông tin nhóm/vai trò và không có cột hay nút gán nhóm/đổi vai trò/gỡ', () => {
    const html = renderToStaticMarkup(<AccountsTable accounts={accounts} families={families} />);
    expect(html).toContain('An');
    expect(html).toContain('Bình');
    expect(html).toContain('Nhà An');
    expect(html).toContain('Quản trị hệ thống');
    expect(html).not.toContain('Thao tác');
    expect(html).not.toContain('Gán nhóm');
    expect(html).not.toContain('Đổi vai trò');
    expect(html).not.toContain('Gỡ khỏi nhóm');
  });

  it('TC-936: tiêu đề /admin hiển thị số đếm và không còn nút Tạo nhóm gia đình', () => {
    const html = renderToStaticMarkup(<AdminHeading families={1} accounts={2} waiting={1} />);
    expect(html).toContain('1 nhóm gia đình');
    expect(html).toContain('2 tài khoản');
    expect(html).not.toContain('Tạo nhóm gia đình');
  });
});
