import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import pg from 'pg';
import { createDatabase } from '@src/shared/db/createDatabase.js';
import { runMigrations } from '@src/shared/db/runMigrations.js';
import { startTestDatabase, type TestDatabase } from '@src/shared/test/startTestDatabase.js';
import { createGoogleIdentityStore } from './createGoogleIdentityStore.js';
import { hashInvitationSecret } from '../../household/infrastructure/hashInvitationSecret.js';

describe('createGoogleIdentityStore (PostgreSQL)', () => {
  let testDb: TestDatabase;
  let owner: pg.Client;
  let pool: pg.Pool;
  let store: ReturnType<typeof createGoogleIdentityStore>;
  const legal = { termsVersionId: randomUUID(), privacyVersionId: randomUUID() };

  beforeAll(async () => {
    testDb = await startTestDatabase();
    await runMigrations(testDb.ownerUrl);
    owner = new pg.Client({ connectionString: testDb.ownerUrl });
    await owner.connect();
    pool = new pg.Pool({ connectionString: testDb.appUrl });
    store = createGoogleIdentityStore(createDatabase(pool));
    await owner.query(
      `INSERT INTO legal_document_versions (id, kind, version, published_at, material, content_path, sha256)
       VALUES ($1, 'terms', '1.0.0', '2026-01-01', true, 'legal/terms.md', repeat('a', 64)),
              ($2, 'privacy', '1.0.0', '2026-01-01', true, 'legal/privacy.md', repeat('b', 64))`,
      [legal.termsVersionId, legal.privacyVersionId],
    );
  });

  beforeEach(async () => {
    await owner.query('DELETE FROM legal_acceptances');
    await owner.query('DELETE FROM family_invitations');
    await owner.query('DELETE FROM accounts');
    await owner.query('DELETE FROM families');
    await owner.query(
      `INSERT INTO system_settings(key, value) VALUES('registration_open', 'true'::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = 'true'::jsonb`,
    );
  });

  afterAll(async () => {
    await owner?.end();
    await pool?.end();
    await testDb?.container.stop();
  });

  it('tạo tài khoản mới với email đã xác minh, legal acceptance và tìm lại theo google_subject', async () => {
    const created = await store.register({
      googleSubject: 'google-sub-1',
      emailNormalized: 'lan@gmail.com',
      displayName: 'Cô Lan',
      legalAcceptance: legal,
    });
    expect(created).toEqual({
      ok: true,
      account: { id: expect.any(String), displayName: 'Cô Lan', familyId: null },
    });
    if (!created.ok) return;
    const row = (
      await owner.query(
        'SELECT username_normalized, email, email_verified_at, google_subject, legal_ref FROM accounts WHERE id=$1',
        [created.account.id],
      )
    ).rows[0];
    expect(row.username_normalized).toBeNull();
    expect(row.email).toBe('lan@gmail.com');
    expect(row.email_verified_at).not.toBeNull();
    expect(row.google_subject).toBe('google-sub-1');
    const accepted = await owner.query('SELECT 1 FROM legal_acceptances WHERE account_ref=$1', [
      row.legal_ref,
    ]);
    expect(accepted.rowCount).toBe(2);
    expect(
      await store.findOrLink({ googleSubject: 'google-sub-1', emailNormalized: 'lan@gmail.com' }),
    ).toEqual({
      kind: 'matched',
      accountId: created.account.id,
    });
  });

  it('tự động liên kết vào tài khoản có email ĐÃ xác minh và từ chối liên kết nếu bị khoá', async () => {
    const accId = randomUUID();
    await owner.query(
      `INSERT INTO accounts(id, username_normalized, display_name, email, email_verified_at)
       VALUES($1, 'me.lan', 'Mẹ Lan', 'lan@gmail.com', now())`,
      [accId],
    );
    expect(
      await store.findOrLink({ googleSubject: 'google-sub-2', emailNormalized: 'lan@gmail.com' }),
    ).toEqual({
      kind: 'matched',
      accountId: accId,
    });
    expect(
      (await owner.query('SELECT google_subject FROM accounts WHERE id=$1', [accId])).rows[0].google_subject,
    ).toBe('google-sub-2');

    await owner.query("UPDATE accounts SET locked_at=now(), lock_reason='abuse' WHERE id=$1", [accId]);
    expect(
      await store.findOrLink({ googleSubject: 'google-sub-2', emailNormalized: 'lan@gmail.com' }),
    ).toEqual({
      kind: 'locked',
    });
  });

  it('KHÔNG liên kết vào tài khoản có email CHƯA xác minh; tạo tài khoản mới độc lập', async () => {
    const unverifiedId = randomUUID();
    await owner.query(
      `INSERT INTO accounts(id, username_normalized, display_name, email, email_verified_at)
       VALUES($1, 'fake.lan', 'Kẻ giả mạo', 'lan@gmail.com', NULL)`,
      [unverifiedId],
    );
    expect(
      await store.findOrLink({ googleSubject: 'google-sub-3', emailNormalized: 'lan@gmail.com' }),
    ).toEqual({
      kind: 'not_found',
    });
    const created = await store.register({
      googleSubject: 'google-sub-3',
      emailNormalized: 'lan@gmail.com',
      displayName: 'Lan Thật',
      legalAcceptance: legal,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.account.id).not.toBe(unverifiedId);
    expect(
      (await owner.query('SELECT google_subject FROM accounts WHERE id=$1', [unverifiedId])).rows[0]
        .google_subject,
    ).toBeNull();
  });

  it('chặn tạo mới khi đóng đăng ký không có lời mời và cho phép nhận lời mời join_family', async () => {
    await owner.query("UPDATE system_settings SET value='false'::jsonb WHERE key='registration_open'");
    expect(
      await store.register({
        googleSubject: 'google-sub-4',
        emailNormalized: 'new@gmail.com',
        displayName: 'Mới',
        legalAcceptance: legal,
      }),
    ).toEqual({ ok: false, code: 'ERR_REGISTRATION_CLOSED' });

    const inviterId = randomUUID();
    const familyId = randomUUID();
    const token = 'join-google-token-secret';
    await owner.query("INSERT INTO families(id, name) VALUES($1, 'Nhà Lan')", [familyId]);
    await owner.query(
      "INSERT INTO accounts(id, username_normalized, display_name, family_id, family_role) VALUES($1, 'chu.ho', 'Chủ hộ', $2, 'main')",
      [inviterId, familyId],
    );
    await owner.query('UPDATE families SET owner_account_id=$1 WHERE id=$2', [inviterId, familyId]);
    await owner.query(
      `INSERT INTO family_invitations(id, kind, family_id, role, token_hash, code_hash, created_by, expires_at)
       VALUES($1, 'join_family', $2, 'member', $3, $4, $5, now() + interval '7 days')`,
      [randomUUID(), familyId, hashInvitationSecret(token), hashInvitationSecret('CODE1234'), inviterId],
    );

    const joined = await store.register({
      googleSubject: 'google-sub-4',
      emailNormalized: 'new@gmail.com',
      displayName: 'Thành viên mới',
      invitationToken: token,
      legalAcceptance: legal,
    });
    expect(joined).toEqual({
      ok: true,
      account: { id: expect.any(String), displayName: 'Thành viên mới', familyId },
    });
  });
});
