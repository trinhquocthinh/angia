export type AdminAuditCategoryTone = 'security' | 'family' | 'account' | 'system';

export type AdminAuditCategory = {
  label: string;
  tone: AdminAuditCategoryTone;
};

const SECURITY_ACTIONS = new Set([
  'account_locked',
  'account_unlocked',
  'password_reset_by_email',
  'password_reset_by_family',
  'account_deleted',
]);

const FAMILY_ACTIONS = new Set([
  'family_created',
  'invitation_created',
  'invitation_revoked',
  'invitation_accepted',
  'member_role_changed',
  'member_removed',
  'member_left',
  'guardian_added',
  'guardian_removed',
  'ownership_transfer_offered',
  'ownership_transfer_accepted',
  'ownership_transfer_declined',
  'ownership_transfer_revoked',
  'family_deletion_requested',
  'family_deletion_revoked',
  'family_deletion_executed',
]);

const ACCOUNT_ACTIONS = new Set(['email_changed']);

// Phân nhóm cấu trúc cho nhật ký quản trị để dễ quét nhanh trên timeline.
export function adminAuditCategory(action: string): AdminAuditCategory {
  if (SECURITY_ACTIONS.has(action)) return { label: 'Bảo mật', tone: 'security' };
  if (FAMILY_ACTIONS.has(action)) return { label: 'Gia đình', tone: 'family' };
  if (ACCOUNT_ACTIONS.has(action)) return { label: 'Tài khoản', tone: 'account' };
  return { label: 'Hệ thống', tone: 'system' };
}
