import { describe, expect, it } from 'vitest';
import { adminAuditCategory } from './adminAuditCategory';

describe('adminAuditCategory', () => {
  it('phân loại đúng nhóm bảo mật, gia đình, tài khoản và hệ thống', () => {
    expect(adminAuditCategory('account_locked')).toEqual({ label: 'Bảo mật', tone: 'security' });
    expect(adminAuditCategory('invitation_created')).toEqual({ label: 'Gia đình', tone: 'family' });
    expect(adminAuditCategory('email_changed')).toEqual({ label: 'Tài khoản', tone: 'account' });
    expect(adminAuditCategory('registration_switch_changed')).toEqual({ label: 'Hệ thống', tone: 'system' });
    expect(adminAuditCategory('unknown_future_action')).toEqual({ label: 'Hệ thống', tone: 'system' });
  });
});
