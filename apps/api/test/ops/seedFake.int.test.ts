import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createArgon2PasswordHasher } from '@src/shared/identity/infrastructure/createArgon2PasswordHasher.js';
import { startHouseholdDatabase } from '@src/shared/test/startHouseholdDatabase.js';

const execute = promisify(execFile);
const script = fileURLToPath(new URL('../../../../scripts/ops/seedFake.ts', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));

interface CredentialFilePayload {
  env: string;
  generatedAt: string;
  accounts: Array<{
    username: string;
    email: string;
    password: string;
    roleLabel: string;
    familyName: string | null;
  }>;
}

describe('E33-S1-T1: lệnh ops:seed-fake nạp dữ liệu giả và từ chối CLI không hợp lệ', () => {
  let t: Awaited<ReturnType<typeof startHouseholdDatabase>>;
  let directory: string;
  const hasher = createArgon2PasswordHasher();
  const objects = new Map<string, Buffer>();
  const storage = {
    put: async (key: string, bytes: Buffer) => {
      objects.set(key, bytes);
    },
    delete: async (key: string) => {
      objects.delete(key);
    },
  };

  const runSeed = async (credentialsFile?: string) => {
    // Import qua URL để test không kéo mã tooling ra ngoài rootDir của API.
    const { runSeedFake } = await import(
      new URL('../../../../scripts/ops/runSeedFake.ts', import.meta.url).href
    );
    const { writeSeedCredentialsFile } = await import(
      new URL('../../../../scripts/ops/writeSeedCredentialsFile.ts', import.meta.url).href
    );
    const { report } = await runSeedFake(t.owner, {
      env: 'test',
      repoRoot,
      storage,
      ...(credentialsFile
        ? {
            beforeCommit: async ({
              report: pending,
              credentials,
            }: {
              report: { seededAt: string };
              credentials: CredentialFilePayload['accounts'];
            }) => {
              await writeSeedCredentialsFile(credentialsFile, 'test', pending.seededAt, credentials);
            },
          }
        : {}),
    });
    return { stdout: JSON.stringify(report) };
  };

  const runCli = (args: string[], url?: string) =>
    execute(process.execPath, ['--import', 'tsx', script, ...args], {
      env: { ...process.env, DATABASE_OWNER_URL: url ?? t.db.ownerUrl },
      timeout: 60_000,
    });

  beforeAll(async () => {
    // Lời mời mẫu được mã hóa bằng khóa này; giá trị chỉ dùng cho test.
    vi.stubEnv('INVITATION_ENCRYPTION_KEY', 'seed-fake-test-invitation-key-0123456789');
    t = await startHouseholdDatabase();
    directory = await mkdtemp(join(tmpdir(), 'angia-seed-fake-'));
  });

  beforeEach(async () => {
    objects.clear();
    await t.owner.query(
      'TRUNCATE families, accounts, admin_audit_events, deleted_usernames, legal_acceptances, legal_document_versions CASCADE',
    );
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await t?.stop();
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  it('TC-879: nạp thành công trên DB rỗng, xác thực Argon2id, ghi file 0600, cô lập RLS và không lộ bí mật', async () => {
    const credentialsPath = join(directory, 'seed-creds.json');
    const { stdout } = await runSeed(credentialsPath);
    const report = JSON.parse(stdout);

    expect(report.env).toBe('test');
    expect(report.productionCopiedRecords).toBe(0);
    expect(report.beforeCounts).toEqual({
      accounts: 0,
      families: 0,
      healthProfiles: 0,
      sourceDocuments: 0,
      adminAuditEvents: 0,
      deletedUsernames: 0,
    });
    expect(report.afterCounts).toMatchObject({
      accounts: 6,
      families: 2,
      healthProfiles: 11,
      profileGuardians: 3,
      sourceDocuments: 10,
      oidcAccounts: 0,
      legalAcceptances: 12,
      adminAuditEvents: 2,
    });
    expect(report.afterCounts.medicationCourses).toBeGreaterThanOrEqual(12);
    expect(report.afterCounts.reminders).toBeGreaterThanOrEqual(12);
    expect(report.afterCounts.painIssues).toBeGreaterThanOrEqual(6);
    expect(report.afterCounts.measurements).toBeGreaterThanOrEqual(24);
    expect(report.families).toHaveLength(2);
    expect(report.accounts).toHaveLength(6);
    const documents = (await t.owner.query<{ image_key: string }>('SELECT image_key FROM source_documents'))
      .rows;
    expect(objects.size).toBe(report.afterCounts.sourceDocuments);
    expect(documents.every(({ image_key: key }) => objects.has(key))).toBe(true);

    const fileStat = await stat(credentialsPath);
    expect(fileStat.mode & 0o777).toBe(0o600);
    const creds = JSON.parse(await readFile(credentialsPath, 'utf8')) as CredentialFilePayload;
    expect(creds.accounts).toHaveLength(6);

    expect(stdout).not.toContain(t.db.ownerUrl);
    expect(stdout).not.toContain('$argon2id$');
    for (const acc of creds.accounts) {
      expect(stdout).not.toContain(acc.password);
    }

    const storedCreds = (
      await t.owner.query<{ username_normalized: string; password_hash: string }>(
        `SELECT a.username_normalized, c.password_hash
         FROM accounts a JOIN account_credentials c ON c.account_id = a.id`,
      )
    ).rows;
    expect(storedCreds).toHaveLength(6);
    for (const acc of creds.accounts) {
      const row = storedCreds.find((r) => r.username_normalized === acc.username);
      expect(row).toBeDefined();
      expect(await hasher.verify(row!.password_hash, acc.password)).toBe(true);
    }

    const unsent = (
      await t.owner.query<{ reminders: number; revisits: number; futureDoses: number; futureTemps: number }>(
        `SELECT
          (SELECT count(*)::int FROM reminders WHERE sent_at IS NULL) AS reminders,
          (SELECT count(*)::int FROM revisit_reminders WHERE sent_at IS NULL) AS revisits,
          (SELECT count(*)::int FROM as_needed_doses WHERE given_at > now()) AS "futureDoses",
          (SELECT count(*)::int FROM temperature_readings WHERE measured_at > now()) AS "futureTemps"`,
      )
    ).rows[0];
    expect(unsent).toEqual({ reminders: 0, revisits: 0, futureDoses: 0, futureTemps: 0 });

    const minorVitals = (
      await t.owner.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM measurements m
         JOIN health_profiles p ON p.id = m.health_profile_id
         WHERE p.vitals_enabled = false`,
      )
    ).rows[0];
    expect(minorVitals?.count).toBe(0);

    const families = report.families as Array<{ id: string; ownerUsername: string; profileCount: number }>;
    const familyA = families.find((f) => f.ownerUsername === 'fake.a.owner')!;
    const familyB = families.find((f) => f.ownerUsername === 'fake.b.owner')!;
    const memberA = (
      await t.owner.query<{ health_profile_id: string }>(
        "SELECT health_profile_id FROM accounts WHERE username_normalized = 'fake.a.member'",
      )
    ).rows[0]!;

    await t.app.query('BEGIN');
    try {
      await t.app.query("SELECT set_config('app.family_id', $1, true)", [familyA.id]);
      const seenByA = (await t.app.query<{ family_id: string }>('SELECT family_id FROM health_profiles'))
        .rows;
      expect(seenByA).toHaveLength(familyA.profileCount);
      expect(seenByA.every((r) => r.family_id === familyA.id)).toBe(true);

      await t.app.query("SELECT set_config('app.family_id', $1, true)", [familyB.id]);
      const seenByB = (await t.app.query<{ family_id: string }>('SELECT family_id FROM health_profiles'))
        .rows;
      expect(seenByB).toHaveLength(familyB.profileCount);
      expect(seenByB.every((r) => r.family_id === familyB.id)).toBe(true);

      await t.app.query("SELECT set_config('app.family_id', $1, true)", [familyA.id]);
      await t.app.query("SELECT set_config('app.self_profile_id', $1, true)", [memberA.health_profile_id]);
      const seenProfilesBySelf = (await t.app.query<{ id: string }>('SELECT id FROM health_profiles')).rows;
      expect(seenProfilesBySelf).toEqual([{ id: memberA.health_profile_id }]);
      const seenPainBySelf = (
        await t.app.query<{ health_profile_id: string }>('SELECT health_profile_id FROM pain_issues')
      ).rows;
      expect(seenPainBySelf.length).toBeGreaterThan(0);
      expect(seenPainBySelf.every((r) => r.health_profile_id === memberA.health_profile_id)).toBe(true);
    } finally {
      await t.app.query('ROLLBACK');
    }
  });

  it('TC-879: từ chối nạp khi DB đã có dữ liệu và không ghi thêm bản ghi nào', async () => {
    await runSeed();
    const beforeCount = (
      await t.owner.query<{ total: number }>('SELECT count(*)::int AS total FROM accounts')
    ).rows[0]!.total;

    await expect(runSeed()).rejects.toThrow('không rỗng');

    const afterCount = (await t.owner.query<{ total: number }>('SELECT count(*)::int AS total FROM accounts'))
      .rows[0]!.total;
    expect(afterCount).toBe(beforeCount);
  });

  it('TC-879: từ chối role runtime, --env lệch tên DB và --env prod', async () => {
    await expect(runCli(['--env', 'test'], t.db.appUrl)).rejects.toMatchObject({ code: 1 });
    await expect(runCli(['--env', 'sit'], t.db.ownerUrl)).rejects.toMatchObject({ code: 1 });
    await expect(runCli(['--env', 'prod'], t.db.ownerUrl)).rejects.toMatchObject({ code: 1 });

    const count = (await t.owner.query<{ total: number }>('SELECT count(*)::int AS total FROM accounts'))
      .rows[0]!.total;
    expect(count).toBe(0);
  });

  it('TC-879: rollback toàn bộ transaction khi ghi --credentials-file thất bại (EISDIR)', async () => {
    const dirAsFile = join(directory, 'existing-dir');
    await mkdir(dirAsFile, { recursive: true });

    await expect(runSeed(dirAsFile)).rejects.toThrow();
    expect(objects.size).toBe(0);

    const counts = (
      await t.owner.query<{ accounts: number; families: number }>(
        `SELECT
          (SELECT count(*)::int FROM accounts) AS accounts,
          (SELECT count(*)::int FROM families) AS families`,
      )
    ).rows[0];
    expect(counts).toEqual({ accounts: 0, families: 0 });
  });
});
