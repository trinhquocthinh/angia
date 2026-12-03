import { randomUUID } from 'node:crypto';
import { SEND_TRANSACTIONAL_EMAIL_QUEUE } from '@angia/contracts';
import { loadHealthMasterKeys, sealQueueMailText } from '@angia/crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPgBoss } from '@src/shared/queue/createPgBoss.js';
import { createSilentLogger } from '@src/shared/test/createSilentLogger.js';
import { createOpsTestS3Client } from '@src/shared/test/createOpsTestS3Client.js';
import { seedOpsFamilyFixtures } from '@src/shared/test/seedOpsRotationFixtures.js';
import { startMigratedTestDatabase } from '@src/shared/test/startMigratedTestDatabase.js';
import type { TestDatabase } from '@src/shared/test/startTestDatabase.js';
import { encryptHealthData } from './encryptHealthData.js';
import { verifyEncryption } from './verifyEncryption.js';

const K1 = `k1:${Buffer.alloc(32, 0x44).toString('base64')}`;
const K2 = `k2:${Buffer.alloc(32, 0x55).toString('base64')}`;
const masterKeys = loadHealthMasterKeys({ masterKeysEnv: K1 });
const nextKeys = loadHealthMasterKeys({ masterKeysEnv: K2 });

describe('Pre-Production ops hardening (TC-952, Ops §11.2–11.3)', () => {
  let db: TestDatabase;
  let owner: pg.Client;

  beforeAll(async () => {
    db = await startMigratedTestDatabase();
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
  });

  afterAll(async () => {
    await owner?.end();
    await db?.container.stop();
  });

  it('encryptHealthData dừng sớm trước khi ghi bất kỳ bảng nào nếu phát hiện va chạm normalizeV1 ở adherence_periods', async () => {
    const s3 = createOpsTestS3Client();
    const fam = randomUUID();
    const prof = randomUUID();
    const acc = randomUUID();
    await owner.query('INSERT INTO families(id,name) VALUES($1,$2)', [fam, 'Nhà va chạm']);
    await owner.query(`INSERT INTO accounts(id,oidc_subject,display_name) VALUES($1::uuid,$1::text,'A')`, [
      acc,
    ]);
    await owner.query(`INSERT INTO health_profiles(id,family_id,display_name) VALUES($1,$2,'Bà Tư')`, [
      prof,
      fam,
    ]);
    await owner.query(
      `INSERT INTO adherence_periods(id,family_id,health_profile_id,medication_name,medication_name_normalized,status,from_date,to_date,recorded_by)
       VALUES ($1,$2,$3,'Amlodipin ５mg','amlodipin 5mg_fw','taking','2026-11-01','2026-11-20',$4),
              ($5,$2,$3,'Amlodipin 5mg','amlodipin 5mg_hw','stopped','2026-11-10','2026-11-25',$4)`,
      [randomUUID(), fam, prof, acc, randomUUID()],
    );
    const { provisionFamilyKeys } = await import('./provisionFamilyKeys.js');
    await provisionFamilyKeys(owner, masterKeys);

    try {
      await expect(
        encryptHealthData({ client: owner, s3: s3.client, bucket: 'b', masterKeys }),
      ).rejects.toThrow(/adherence_periods/);
      const checkProfile = await owner.query<{ display_name: string }>(
        'SELECT display_name FROM health_profiles WHERE id=$1',
        [prof],
      );
      expect(checkProfile.rows[0]!.display_name).toBe('Bà Tư');
    } finally {
      await owner.query('DELETE FROM adherence_periods WHERE family_id=$1', [fam]);
      await owner.query('DELETE FROM health_profiles WHERE family_id=$1', [fam]);
      await owner.query('DELETE FROM family_data_keys WHERE family_id=$1', [fam]);
      await owner.query('DELETE FROM families WHERE id=$1', [fam]);
    }
  });

  it('verifyEncryption từ chối khi thiếu object S3 tham chiếu, hỏng byte cuối ZIP/ảnh hoặc còn job pgboss email hỏng/thiếu KEK', async () => {
    const s3 = createOpsTestS3Client();
    const fx = await seedOpsFamilyFixtures(owner, s3, masterKeys, 'Nhà Verify Đầy Đủ');
    expect((await verifyEncryption({ client: owner, s3: s3.client, bucket: 'b', masterKeys })).ok).toBe(true);

    // 1. Hỏng byte cuối của export ZIP -> verify phải phát hiện không giải mã được.
    const origExport = Buffer.from(s3.objects.get(fx.exportKey)!.body);
    const badExport = Buffer.from(origExport);
    badExport[badExport.byteLength - 1]! ^= 0xff;
    s3.objects.get(fx.exportKey)!.body = badExport;
    const tamperedAudit = await verifyEncryption({ client: owner, s3: s3.client, bucket: 'b', masterKeys });
    expect(tamperedAudit.ok).toBe(false);
    expect(tamperedAudit.s3.unencryptedObjects).toBe(1);
    s3.objects.get(fx.exportKey)!.body = origExport;

    // 2. Mất object S3 tham chiếu -> missingReferencedObjects chứa key thiếu.
    const savedDoc = s3.objects.get(fx.imgKey)!;
    s3.objects.delete(fx.imgKey);
    const missingAudit = await verifyEncryption({ client: owner, s3: s3.client, bucket: 'b', masterKeys });
    expect(missingAudit.ok).toBe(false);
    expect(missingAudit.s3.missingReferencedObjects).toEqual([fx.imgKey]);
    s3.objects.set(fx.imgKey, savedDoc);

    // 3. Hàng đợi pgboss có job plaintext #token= hoặc bọc bằng KEK cũ k1 khi ring mới chỉ có k2 -> invalidQueueEmailJobs = 2.
    const boss = createPgBoss(db.appUrl, createSilentLogger());
    await boss.start();
    try {
      await boss.createQueue(SEND_TRANSACTIONAL_EMAIL_QUEUE);
      await boss.send(SEND_TRANSACTIONAL_EMAIL_QUEUE, {
        to: 'u@example.test',
        subject: 'Reset',
        text: 'https://a.test/reset#token=plain',
      });
      await boss.send(SEND_TRANSACTIONAL_EMAIL_QUEUE, {
        to: 'u2@example.test',
        subject: 'Reset 2',
        sealedText: sealQueueMailText(masterKeys, {
          to: 'u2@example.test',
          subject: 'Reset 2',
          text: 'https://a.test/reset#token=secret',
        }),
      });
      const queueAudit = await verifyEncryption({
        client: owner,
        s3: s3.client,
        bucket: 'b',
        masterKeys: nextKeys,
      });
      expect(queueAudit.ok).toBe(false);
      expect(queueAudit.invalidQueueEmailJobs).toBe(2);
    } finally {
      await owner.query(`DELETE FROM pgboss.job WHERE name = $1`, [SEND_TRANSACTIONAL_EMAIL_QUEUE]);
      await boss.stop({ graceful: false });
    }
  });
});
