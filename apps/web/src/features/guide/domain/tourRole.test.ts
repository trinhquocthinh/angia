import { describe, expect, it } from 'vitest';
import { resolveTourRole } from './tourRole';

describe('resolveTourRole', () => {
  it('TC-863: phân loại đúng Chủ hộ, Đồng quản lý và Thành viên khi đã có nhà', () => {
    expect(resolveTourRole({ family: { isOwner: true }, role: 'main' })).toBe('owner');
    expect(resolveTourRole({ family: { isOwner: false }, role: 'main' })).toBe('co_manager');
    expect(resolveTourRole({ family: { isOwner: false }, role: 'member' })).toBe('member');
    expect(resolveTourRole({ family: { isOwner: true }, role: 'member' })).toBe('member');
  });

  it('TC-864: trả về null khi chưa có nhà hoặc chưa có vai trò', () => {
    expect(resolveTourRole({ family: null, role: 'main' })).toBeNull();
    expect(resolveTourRole({ family: { isOwner: true }, role: null })).toBeNull();
    expect(resolveTourRole({ family: null, role: null })).toBeNull();
  });
});
