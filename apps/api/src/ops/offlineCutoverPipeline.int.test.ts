import { createHash, randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import {
  ANGIAE01_CONTENT_TYPE,
  buildFamilyEnvelopeFromRows,
  decryptAngiae01StreamToBuffer,
  loadHealthMasterKeys,
} from '@angia/crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '@src/shared/db/runMigrations.js';
import { createOpsTestS3Client } from '@src/shared/test/createOpsTestS3Client.js';
import { startTestDatabase, type TestDatabase } from '@src/shared/test/startTestDatabase.js';
import { encryptHealthData } from './encryptHealthData.js';
import { HEALTH_TABLE_CRYPTO_SPECS } from './healthTableCryptoSpecs.js';
import { envelopeToObjectKeyProvider } from './keyAdminSession.js';
import { provisionFamilyKeys } from './provisionFamilyKeys.js';
import { verifyEncryption } from './verifyEncryption.js';

const masterKeys = loadHealthMasterKeys({
  masterKeysEnv: `k1:${Buffer.alloc(32, 0x33).toString('base64')}`,
});
const RAW_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const RAW_PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

async function seedPlaintextPreV12Family(
  owner: pg.Client,
  s3: ReturnType<typeof createOpsTestS3Client>,
  label: string,
  usePng: boolean,
) {
  const [fam, prof, acc, batch, doc, rx, item, course, rem, issue] = Array.from(
    { length: 10 },
    randomUUID,
  ) as [string, string, string, string, string, string, string, string, string, string];
  await owner.query('INSERT INTO families(id,name) VALUES($1,$2)', [fam, label]);
  await owner.query(`INSERT INTO accounts(id,oidc_subject,display_name) VALUES($1::uuid,$1::text,'Main')`, [
    acc,
  ]);
  await owner.query(
    `INSERT INTO health_profiles(id,family_id,display_name,birth_year,consent_status,consent_source,consent_confirmed_at,consent_confirmed_by,consent_basis,consent_respondent_name)
     VALUES($1,$2,$3,'1962','confirmed','main_attested',now(),$4,'guardian','Người giám hộ')`,
    [prof, fam, `Tên ${label}`, acc],
  );
  const rawBytes = usePng ? RAW_PNG : RAW_JPEG;
  const rawSha = createHash('sha256').update(rawBytes).digest('hex');
  const imgKey = `families/${fam}/profiles/${prof}/documents/${doc}/${usePng ? 'ocr/a/b.png' : 'images/raw.jpg'}`;
  s3.objects.set(imgKey, { body: rawBytes, contentType: usePng ? 'image/png' : 'image/jpeg' });
  await owner.query(
    `INSERT INTO upload_batches(id,family_id,health_profile_id,created_by) VALUES($1,$2,$3,$4)`,
    [batch, fam, prof, acc],
  );
  await owner.query(
    `INSERT INTO source_documents(id,family_id,health_profile_id,batch_id,status,document_date,image_key,image_sha256,mime_type,size_bytes)
     VALUES($1,$2,$3,$4,'approved','2026-12-01',$5,$6,$7,$8)`,
    [doc, fam, prof, batch, imgKey, rawSha, usePng ? 'image/png' : 'image/jpeg', rawBytes.byteLength],
  );
  await owner.query(
    `INSERT INTO extractions(id,family_id,source_document_id,provider,model,payload,cost_usd) VALUES($1,$2,$3,'openrouter','m',$4,0.002)`,
    [randomUUID(), fam, doc, JSON.stringify({ facility: `BV ${label}`, items: [] })],
  );
  await owner.query(
    `INSERT INTO consent_invitations(id,family_id,profile_id,token_hash,expires_at,decision,respondent_name,basis,responded_at)
     VALUES($1,$2,$3,$4,now()+interval '1 day','accepted','Bác Ba','guardian',now())`,
    [randomUUID(), fam, prof, randomUUID()],
  );
  await owner.query(
    `INSERT INTO prescriptions(id,family_id,health_profile_id,source_document_id,issued_date,facility,diagnosis)
     VALUES($1,$2,$3,$4,'2026-12-01',$5,$6)`,
    [rx, fam, prof, doc, `Phòng khám ${label}`, 'Tiểu đường týp 2'],
  );
  await owner.query(
    `INSERT INTO prescription_items(id,family_id,prescription_id,position,name,name_normalized,strength,quantity_per_dose,dose_unit,slots,long_term,note,total_quantity,min_interval_text)
     VALUES($1,$2,$3,0,'Đường Huyết ５mg','duong huyet 5mg','5mg','1.0','viên',ARRAY['as_needed']::text[],true,'Sau ăn','30','Cách 6 giờ')`,
    [item, fam, rx],
  );
  await owner.query(
    `INSERT INTO medication_courses(id,family_id,health_profile_id,prescription_item_id,source,name,name_normalized,strength,quantity_per_dose,dose_unit,slots,start_date,status,user_interval_text)
     VALUES($1,$2,$3,$4,'prescription','Glucophage 500mg','glucophage 500mg','500mg','1','viên',ARRAY['as_needed']::text[],'2026-12-01','active','Cách 8 giờ')`,
    [course, fam, prof, item],
  );
  await owner.query(
    `INSERT INTO reminders(id,family_id,health_profile_id,date,slot,scheduled_at,medications)
     VALUES($1,$2,$3,'2026-12-02','morning',now(),$4)`,
    [rem, fam, prof, JSON.stringify([{ courseId: course, name: 'Glucophage 500mg' }])],
  );
  await owner.query(
    `INSERT INTO dose_confirmations(id,family_id,health_profile_id,date,slot,reminder_id,confirmed_by_account_id,confirmed_by_name,confirmed_at)
     VALUES($1,$2,$3,'2026-12-02','morning',$4,$5,'Con Gái',now())`,
    [randomUUID(), fam, prof, rem, acc],
  );
  await owner.query(
    `INSERT INTO as_needed_doses(id,family_id,health_profile_id,medication_course_id,given_at,quantity,unit)
     VALUES($1,$2,$3,$4,now(),'2.00','viên')`,
    [randomUUID(), fam, prof, course],
  );
  await owner.query(
    `INSERT INTO adherence_periods(id,family_id,health_profile_id,medication_name,medication_name_normalized,status,from_date,to_date,recorded_by)
     VALUES($1,$2,$3,'Losartan','losartan','taking','2026-11-01','2026-12-01',$4)`,
    [randomUUID(), fam, prof, acc],
  );
  await owner.query(
    `INSERT INTO lab_results(id,family_id,health_profile_id,source_document_id,result_date,test_name,test_name_normalized,value,unit,reference_range,facility)
     VALUES($1,$2,$3,$4,'2026-12-01','HbA1c','hba1c','6.8','%','<6.5',$5)`,
    [randomUUID(), fam, prof, doc, `XN ${label}`],
  );
  await owner.query(
    `INSERT INTO measurements(id,family_id,health_profile_id,source_document_id,kind,measured_on,measured_time,systolic,diastolic,pulse,glucose_value,glucose_unit)
     VALUES($1,$2,$3,$4,'blood_pressure','2026-12-01','07:30','128','82','74','6.4','mmol/L')`,
    [randomUUID(), fam, prof, doc],
  );
  await owner.query(
    `INSERT INTO temperature_readings(id,family_id,health_profile_id,celsius,measured_at) VALUES($1,$2,$3,'37.2',now())`,
    [randomUUID(), fam, prof],
  );
  await owner.query(
    `INSERT INTO pain_issues(id,family_id,health_profile_id,region,side,title,location_hmac,status)
     VALUES($1,$2,$3,'shoulder','right','Đau vai phải','shoulder:right','tracking')`,
    [issue, fam, prof],
  );
  await owner.query(
    `INSERT INTO pain_entries(id,family_id,pain_issue_id,health_profile_id,level,recorded_at,note)
     VALUES($1,$2,$3,$4,'6',now(),'Đỡ hơn sau tập')`,
    [randomUUID(), fam, issue, prof],
  );
  await owner.query(
    `INSERT INTO exercise_notes(id,family_id,pain_issue_id,health_profile_id,name,source,prescriber,start_date,note)
     VALUES($1,$2,$3,$4,'Xoay khớp vai','prescribed','BS Tâm','2026-12-01','Ngày 2 lần')`,
    [randomUUID(), fam, issue, prof],
  );
  return { fam, prof, doc, imgKey, rawBytes, rawSha };
}

describe('TC-952: Offline Cutover + Purge tàn dư tiền-v1.2 (SPEC-087, Ops §11)', () => {
  let db: TestDatabase;
  let owner: pg.Client;

  beforeAll(async () => {
    db = await startTestDatabase();
    await runMigrations(db.ownerUrl);
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
  });

  afterAll(async () => {
    await owner?.end();
    await db?.container.stop();
  });

  it('TC-952: provision -> encrypt-health-data (idempotent) -> verify-encryption (abort multipart, purge S3 mồ côi, bật CHECK) -> VACUUM FULL ANALYZE', async () => {
    const s3 = createOpsTestS3Client();
    const families = [
      await seedPlaintextPreV12Family(owner, s3, 'Gia đình 1', false),
      await seedPlaintextPreV12Family(owner, s3, 'Gia đình 2', true),
      await seedPlaintextPreV12Family(owner, s3, 'Gia đình 3', false),
    ];
    s3.objects.set('families/orphan-key/images/dangling.jpg', {
      body: Buffer.from([1, 2, 3]),
      contentType: 'image/jpeg',
    });
    s3.multiparts.push(
      { Key: 'families/a/upload.part', UploadId: 'u-1' },
      { Key: 'families/b/upload.part', UploadId: 'u-2' },
    );
    await owner.query('ANALYZE');

    expect(await provisionFamilyKeys(owner, masterKeys)).toEqual({
      totalFamilies: 3,
      provisioned: 3,
      alreadyProvisioned: 0,
    });
    expect(await provisionFamilyKeys(owner, masterKeys)).toEqual({
      totalFamilies: 3,
      provisioned: 0,
      alreadyProvisioned: 3,
    });

    const preVerify = await verifyEncryption({ client: owner, s3: s3.client, bucket: 'b', masterKeys });
    expect(preVerify.ok).toBe(false);
    expect(preVerify.s3.abortedMultipartUploads).toBe(2);
    expect(s3.multiparts).toEqual([]);
    expect(preVerify.s3.unencryptedObjects).toBe(3);

    const enc1 = await encryptHealthData({ client: owner, s3: s3.client, bucket: 'b', masterKeys });
    expect(enc1.familiesProcessed).toBe(3);
    expect(enc1.rowsEncrypted).toBe(51);
    expect(enc1.objectsEncrypted).toBe(3);
    expect(await encryptHealthData({ client: owner, s3: s3.client, bucket: 'b', masterKeys })).toEqual({
      familiesProcessed: 3,
      rowsEncrypted: 0,
      objectsEncrypted: 0,
    });

    const orphanOnly = await verifyEncryption({ client: owner, s3: s3.client, bucket: 'b', masterKeys });
    expect(orphanOnly.ok).toBe(false);
    expect(orphanOnly.s3.orphanObjects).toEqual(['families/orphan-key/images/dangling.jpg']);

    const verified = await verifyEncryption({
      client: owner,
      s3: s3.client,
      bucket: 'b',
      masterKeys,
      purgeOrphans: true,
      enforceChecks: true,
    });
    expect(verified.ok).toBe(true);
    expect(verified.checksEnforced).toBe(true);
    expect(verified.s3.orphanObjects).toEqual([]);
    expect(s3.objects.has('families/orphan-key/images/dangling.jpg')).toBe(false);

    await expect(
      owner.query(`UPDATE health_profiles SET display_name='plaintext' WHERE id=$1`, [families[0]!.prof]),
    ).rejects.toMatchObject({ code: '23514' });

    for (const table of [...HEALTH_TABLE_CRYPTO_SPECS.map((s) => s.table), 'source_documents']) {
      await owner.query(`VACUUM FULL "${table}"`);
      await owner.query(`ANALYZE "${table}"`);
    }
    const statCount = await owner.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM pg_statistic WHERE stavalues1::text LIKE '%Tiểu đường týp 2%' OR stavalues1::text LIKE '%Glucophage%'`,
    );
    expect(statCount.rows[0]!.n).toBe('0');

    for (const fam of families) {
      const stored = s3.objects.get(fam.imgKey)!;
      expect(stored.contentType).toBe(ANGIAE01_CONTENT_TYPE);
      const env = buildFamilyEnvelopeFromRows(
        masterKeys,
        fam.fam,
        (
          await owner.query(
            'SELECT family_id AS "familyId", dek_version AS "dekVersion", state, wrapping_mode AS "wrappingMode", kek_id AS "kekId", wrapped_dek AS "wrappedDek" FROM family_data_keys WHERE family_id=$1',
            [fam.fam],
          )
        ).rows,
      );
      expect(
        await decryptAngiae01StreamToBuffer({
          source: Readable.from([stored.body]),
          familyId: fam.fam,
          objectKey: fam.imgKey,
          keyProvider: envelopeToObjectKeyProvider(env),
        }),
      ).toEqual(fam.rawBytes);
    }
  });
});
