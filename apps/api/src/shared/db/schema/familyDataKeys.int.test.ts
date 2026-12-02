import { randomBytes, randomUUID } from 'node:crypto';
import {
  createFamilyEnvelopeCrypto,
  deriveFamilySubkeys,
  generateFamilyDek,
  loadHealthMasterKeys,
  unwrapFamilyDek,
  wrapFamilyDek,
} from '@angia/crypto';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, type Database } from '../createDatabase.js';
import { withFamilyScope } from '../withFamilyScope.js';
import { withSelfScope } from '../withSelfScope.js';
import { runMigrations } from '../runMigrations.js';
import { DATA_EXPORT_ROLE } from '@src/shared/test/expectedRlsPolicies.js';
import { startTestDatabase, type TestDatabase } from '@src/shared/test/startTestDatabase.js';

const KEY_ADMIN_ROLE = 'angia_test_key_admin';
const K1 = `k1:${Buffer.alloc(32, 0x11).toString('base64')}`;
const K2 = `k2:${Buffer.alloc(32, 0x22).toString('base64')}`;
const masterKeys = loadHealthMasterKeys({ masterKeysEnv: `${K2},${K1}` });

describe('E34-S2-T1 (TC-953, TC-954): lược đồ family_data_keys, RLS đa luồng & roles', () => {
  let db: TestDatabase;
  let owner: pg.Client;
  let app: pg.Client;
  let pool: pg.Pool;
  let database: Database;

  const seedFamily = async (name = 'Nhà') => {
    const familyId = randomUUID();
    const profileId = randomUUID();
    await owner.query('INSERT INTO families(id,name) VALUES($1,$2)', [familyId, name]);
    await owner.query(`INSERT INTO health_profiles(id,family_id,display_name) VALUES($1,$2,'Mẹ')`, [
      profileId,
      familyId,
    ]);
    return { familyId, profileId };
  };
  const insertKey = (
    c: pg.Client,
    familyId: string,
    ver = 1,
    state = 'active',
    mode = 'server_kek_v1',
    kekId = 'k1',
    wrapped: Buffer = randomBytes(60),
  ) =>
    c.query(
      `INSERT INTO family_data_keys(family_id,dek_version,state,wrapping_mode,kek_id,wrapped_dek)
       VALUES($1,$2,$3,$4,$5,$6)`,
      [familyId, ver, state, mode, kekId, wrapped],
    );

  beforeAll(async () => {
    db = await startTestDatabase();
    await runMigrations(db.ownerUrl);
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    app = new pg.Client({ connectionString: db.appUrl });
    await app.connect();
    pool = new pg.Pool({ connectionString: db.appUrl });
    database = createDatabase(pool);
  });
  afterAll(async () => {
    await pool?.end();
    await app?.end();
    await owner?.end();
    await db?.container.stop();
  });

  it('ràng buộc PK kép, duy nhất 1 active mỗi nhà, độ dài wrapped_dek và ON DELETE CASCADE', async () => {
    const { familyId } = await seedFamily();
    await insertKey(owner, familyId, 1, 'decrypt_only');
    await insertKey(owner, familyId, 2, 'active');
    await expect(insertKey(owner, familyId, 1, 'retired')).rejects.toMatchObject({ code: '23505' });
    await expect(insertKey(owner, familyId, 3, 'active')).rejects.toMatchObject({ code: '23505' });
    for (const bad of [
      () => insertKey(owner, familyId, 0, 'retired'),
      () => insertKey(owner, familyId, 4, 'unknown'),
      () => insertKey(owner, familyId, 4, 'retired', 'unknown'),
      () => insertKey(owner, familyId, 4, 'retired', 'server_kek_v1', '  '),
      () => insertKey(owner, familyId, 4, 'retired', 'server_kek_v1', 'k1', randomBytes(59)),
    ])
      await expect(bad()).rejects.toMatchObject({ code: '23514' });
    await owner.query('DELETE FROM health_profiles WHERE family_id=$1', [familyId]);
    await owner.query('DELETE FROM families WHERE id=$1', [familyId]);
    expect((await owner.query('SELECT 1 FROM family_data_keys WHERE family_id=$1', [familyId])).rows).toEqual(
      [],
    );
  });

  it('TC-953: withSelfScope đọc & giải mã được khóa nhưng không ghi; app không UPDATE/DELETE/TRUNCATE', async () => {
    const a = await seedFamily('Nhà A');
    const b = await seedFamily('Nhà B');
    const dek = generateFamilyDek();
    const { kekId, wrappedDek } = wrapFamilyDek(masterKeys, { familyId: a.familyId, dekVersion: 1, dek });
    await insertKey(owner, a.familyId, 1, 'active', 'server_kek_v1', kekId, wrappedDek);
    await insertKey(owner, b.familyId, 1, 'active');

    const aad = {
      familyId: a.familyId,
      ownerId: a.profileId,
      table: 'prescriptions',
      rowId: 'row-1',
      column: 'diagnosis',
    };
    const cipher = createFamilyEnvelopeCrypto(a.familyId, [
      deriveFamilySubkeys(dek, a.familyId, 1),
    ]).sealColumn(aad, 'Viêm họng');

    expect((await app.query('SELECT family_id FROM family_data_keys')).rows).toEqual([]);
    await expect(insertKey(app, a.familyId, 9, 'retired')).rejects.toMatchObject({ code: '42501' });

    const seenByB = await withFamilyScope(database, b.familyId, (tx) =>
      tx.execute<{ family_id: string }>(sql`SELECT family_id FROM family_data_keys`),
    );
    expect(seenByB.rows).toEqual([{ family_id: b.familyId }]);

    const decrypted = await withSelfScope(
      database,
      { familyId: a.familyId, profileId: a.profileId },
      async (tx) => {
        const res = await tx.execute<{ kek_id: string; wrapped_dek: Buffer; dek_version: number }>(
          sql`SELECT dek_version, kek_id, wrapped_dek FROM family_data_keys WHERE state='active'`,
        );
        expect(res.rows).toHaveLength(1);
        const row = res.rows[0]!;
        const rawDek = unwrapFamilyDek(masterKeys, {
          familyId: a.familyId,
          dekVersion: row.dek_version,
          kekId: row.kek_id,
          wrappedDek: row.wrapped_dek,
        });
        return createFamilyEnvelopeCrypto(a.familyId, [
          deriveFamilySubkeys(rawDek, a.familyId, row.dek_version),
        ]).openColumn(aad, cipher);
      },
    );
    expect(decrypted).toBe('Viêm họng');

    await expect(
      withSelfScope(database, { familyId: a.familyId, profileId: a.profileId }, (tx) =>
        tx.execute(
          sql`INSERT INTO family_data_keys(family_id,dek_version,state,kek_id,wrapped_dek)
              VALUES(${a.familyId}::uuid,2,'retired','k1',${randomBytes(60)})`,
        ),
      ),
    ).rejects.toMatchObject({ cause: { code: '42501' } });

    for (const stmt of [
      `UPDATE family_data_keys SET state='retired'`,
      'DELETE FROM family_data_keys',
      'TRUNCATE family_data_keys',
    ])
      await expect(app.query(stmt)).rejects.toMatchObject({ code: '42501' });
  });

  it('SPEC-087: role _key_admin NOLOGIN NOBYPASSRLS tách khỏi _app, xoay được KEK/DEK nhưng không DELETE', async () => {
    const { rows: roleRows } = await owner.query(
      `SELECT rolcanlogin, rolbypassrls, rolsuper,
              pg_has_role('angia_test_app', $1, 'MEMBER') AS app_member
       FROM pg_roles WHERE rolname = $1`,
      [KEY_ADMIN_ROLE],
    );
    expect(roleRows).toEqual([
      { rolcanlogin: false, rolbypassrls: false, rolsuper: false, app_member: false },
    ]);
    await app.query('BEGIN');
    await expect(app.query(`SET LOCAL ROLE ${KEY_ADMIN_ROLE}`)).rejects.toMatchObject({ code: '42501' });
    await app.query('ROLLBACK');

    const a = await seedFamily();
    const expId = randomUUID();
    const accId = randomUUID();
    await owner.query(`INSERT INTO accounts(id,oidc_subject,display_name) VALUES($1::uuid,$1::text,'U')`, [
      accId,
    ]);
    await owner.query(
      `INSERT INTO data_exports(id,account_id,status,object_key,expires_at,kek_id,wrapped_key)
       VALUES($1,$2,'ready',$3,now()+interval '24 hours','k1',$4)`,
      [expId, accId, `exports/${expId}.zip`, randomBytes(60)],
    );
    await insertKey(owner, a.familyId, 1, 'active', 'server_kek_v1', 'k1', randomBytes(60));

    await owner.query('BEGIN');
    try {
      await owner.query(`SELECT set_config('app.family_id', $1, true)`, [a.familyId]);
      await owner.query(`SET LOCAL ROLE ${KEY_ADMIN_ROLE}`);
      await owner.query(
        `UPDATE family_data_keys SET state='decrypt_only', kek_id='k2', wrapped_dek=$1, rotated_at=now() WHERE dek_version=1`,
        [randomBytes(60)],
      );
      await insertKey(owner, a.familyId, 2, 'active', 'server_kek_v1', 'k2', randomBytes(60));
      await owner.query(`UPDATE data_exports SET kek_id='k2', wrapped_key=$2 WHERE id=$1`, [
        expId,
        randomBytes(60),
      ]);
      await expect(owner.query('DELETE FROM family_data_keys')).rejects.toMatchObject({ code: '42501' });
    } finally {
      await owner.query('ROLLBACK');
    }
  });

  it('TC-954: _data_export chỉ đọc family_data_keys của nhà có cửa sổ 7 ngày còn hạn kèm profile', async () => {
    const a = await seedFamily('Nhà cũ A');
    const b = await seedFamily('Nhà khác B');
    const [removed, expired, noProfile] = [randomUUID(), randomUUID(), randomUUID()];
    for (const acc of [removed, expired, noProfile])
      await owner.query(`INSERT INTO accounts(id,oidc_subject,display_name) VALUES($1::uuid,$1::text,'U')`, [
        acc,
      ]);
    await insertKey(owner, a.familyId, 1, 'active');
    await insertKey(owner, b.familyId, 1, 'active');
    await owner.query(
      `INSERT INTO removed_member_windows(account_id,family_id,health_profile_id,removed_at,expires_at)
       VALUES ($1,$2,$3,now()-interval '2 days',now()-interval '2 days'+interval '168 hours'),
              ($4,$2,$3,now()-interval '8 days',now()-interval '8 days'+interval '168 hours'),
              ($5,$2,NULL,now()-interval '1 day',now()-interval '1 day'+interval '168 hours')`,
      [removed, a.familyId, a.profileId, expired, noProfile],
    );

    const queryAsExport = async (accountId: string, familyId: string) => {
      await app.query('BEGIN');
      try {
        await app.query(`SELECT set_config('app.export_account_id', $1, true)`, [accountId]);
        await app.query(`SELECT set_config('app.family_id', $1, true)`, [familyId]);
        await app.query(`SET LOCAL ROLE ${DATA_EXPORT_ROLE}`);
        return (await app.query('SELECT family_id, dek_version FROM family_data_keys')).rows;
      } finally {
        await app.query('ROLLBACK');
      }
    };
    expect(await queryAsExport(removed, a.familyId)).toEqual([{ family_id: a.familyId, dek_version: 1 }]);
    expect(await queryAsExport(removed, b.familyId)).toEqual([]);
    expect(await queryAsExport(expired, a.familyId)).toEqual([]);
    expect(await queryAsExport(noProfile, a.familyId)).toEqual([]);
  });
});
