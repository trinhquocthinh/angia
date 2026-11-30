import { describe, expect, it } from 'vitest';
import { parseHelpRoleParam, resolveHelpRole } from './resolveHelpRole';

describe('resolveHelpRole', () => {
  it('TC-866: parseHelpRoleParam chỉ chấp nhận 3 vai trò hợp lệ', () => {
    expect(parseHelpRoleParam('owner')).toBe('owner');
    expect(parseHelpRoleParam('co_manager')).toBe('co_manager');
    expect(parseHelpRoleParam('member')).toBe('member');
    expect(parseHelpRoleParam('admin')).toBeNull();
    expect(parseHelpRoleParam('')).toBeNull();
    expect(parseHelpRoleParam(undefined)).toBeNull();
    expect(parseHelpRoleParam(123)).toBeNull();
  });

  it('TC-866: ưu tiên ?role= hợp lệ hơn vai trò hiện tại của phiên', () => {
    expect(resolveHelpRole('member', { family: { isOwner: true }, role: 'main' })).toBe('member');
    expect(resolveHelpRole('co_manager', { family: null, role: null })).toBe('co_manager');
    expect(resolveHelpRole('owner', { family: { isOwner: false }, role: 'member' })).toBe('owner');
  });

  it('TC-866: khi ?role= thiếu hoặc không hợp lệ thì dùng vai trò theo phiên', () => {
    expect(resolveHelpRole(undefined, { family: { isOwner: true }, role: 'main' })).toBe('owner');
    expect(resolveHelpRole('invalid', { family: { isOwner: false }, role: 'main' })).toBe('co_manager');
    expect(resolveHelpRole(undefined, { family: { isOwner: false }, role: 'member' })).toBe('member');
  });

  it('TC-866: tài khoản chưa có nhà mặc định mở tab Chủ hộ', () => {
    expect(resolveHelpRole(undefined, { family: null, role: null })).toBe('owner');
    expect(resolveHelpRole('unknown', { family: null, role: null })).toBe('owner');
  });
});
