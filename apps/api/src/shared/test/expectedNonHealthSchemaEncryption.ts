import type { ColumnEncryptionClass, TableEncryptionSpec } from './schemaEncryptionInventory.js';

function nonHealthSpec(plain: readonly string[], dedicated: readonly string[] = []): TableEncryptionSpec {
  const columns: Record<string, ColumnEncryptionClass> = {};
  for (const col of plain) columns[col] = 'plaintext_metadata';
  for (const col of dedicated) columns[col] = 'dedicated_crypto';
  return { ownerColumn: null, columns };
}

// 45 bảng tài khoản, RBAC, lịch/đồng thuận không chứa dữ liệu lâm sàng và vận hành hệ thống.
export const NON_HEALTH_SCHEMA_ENCRYPTION: Readonly<Record<string, TableEncryptionSpec>> = {
  account_credentials: nonHealthSpec([], ['password_hash']),
  accounts: nonHealthSpec([
    'oidc_subject',
    'google_subject',
    'username_normalized',
    'legal_ref',
    'email',
    'pending_email',
    'lock_reason',
    'display_name',
    'family_role',
  ]),
  admin_audit_events: nonHealthSpec(['actor_account_id', 'action', 'metadata']),
  ai_billing_sources: nonHealthSpec(['provider', 'status'], ['credential_fingerprint']),
  ai_provider_charges: nonHealthSpec(['external_id']),
  ai_routing_audit: nonHealthSpec(['settings']),
  ai_routing_settings: nonHealthSpec(['settings']),
  consent_legacy_attestations: nonHealthSpec(['basis']),
  data_exports: nonHealthSpec(['status', 'object_key', 'kek_id']),
  deleted_usernames: nonHealthSpec([], ['username_hash']),
  dose_slots: nonHealthSpec(['slot']),
  email_verification_tokens: nonHealthSpec(['email'], ['token_hash']),
  extraction_reservations: nonHealthSpec(['month']),
  extraction_spend: nonHealthSpec(['month']),
  families: nonHealthSpec(['name']),
  family_data_keys: nonHealthSpec(['state', 'wrapping_mode', 'kek_id']),
  family_deletion_requests: nonHealthSpec(['status', 'cancel_reason']),
  family_extraction_spend: nonHealthSpec(['month']),
  family_invitations: nonHealthSpec(['kind', 'role'], ['token_hash', 'code_hash', 'secret_ciphertext']),
  family_scan_quotas: nonHealthSpec(['month', 'status']),
  legal_acceptances: nonHealthSpec(['account_ref']),
  legal_document_versions: nonHealthSpec(['kind', 'version', 'content_path'], ['sha256']),
  object_purges: nonHealthSpec(['object_key', 'last_error']),
  ocr_operations: nonHealthSpec(['month', 'state']),
  ownership_transfer_offers: nonHealthSpec(['status']),
  pain_issue_status_events: nonHealthSpec(['kind']),
  password_reset_tokens: nonHealthSpec([], ['token_hash']),
  profile_guardians: nonHealthSpec([]),
  profile_link_events: nonHealthSpec(['action', 'actor_role']),
  profile_link_invitations: nonHealthSpec(['decision'], ['token_hash']),
  push_subscriptions: nonHealthSpec(['auth_method', 'endpoint'], ['endpoint_hash', 'p256dh', 'auth']),
  rate_limit_buckets: nonHealthSpec([], ['key_hash']),
  registration_events: nonHealthSpec([], ['ip_hash']),
  registration_proof_uses: nonHealthSpec([], ['jti_hash']),
  reminder_deliveries: nonHealthSpec(['status', 'last_error']),
  reminder_recipients: nonHealthSpec([]),
  removed_member_windows: nonHealthSpec([]),
  revisit_reminders: nonHealthSpec(['offset_kind']),
  scan_quota_audit: nonHealthSpec(['month', 'before', 'after', 'reason']),
  scan_quota_months: nonHealthSpec(['month']),
  scan_quota_policy: nonHealthSpec([]),
  scan_quota_policy_audit: nonHealthSpec(['before', 'after']),
  sessions: nonHealthSpec(['auth_method'], ['csrf_token']),
  system_settings: nonHealthSpec(['key', 'value']),
  upload_batches: nonHealthSpec([]),
};
