import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  seedEncryptedClinicalTables,
  seedEncryptedMonitoringTables,
  testCipher as enc,
  testHmac as hmac,
} from '@src/shared/test/seedEncryptedHealthTables.js';
import { startMigratedTestDatabase } from '@src/shared/test/startMigratedTestDatabase.js';
import type { TestDatabase } from '@src/shared/test/startTestDatabase.js';

const EXPECTED_TEXT_COLUMNS: ReadonlyArray<[string, readonly string[]]> = [
  ['health_profiles', ['display_name', 'birth_year', 'consent_respondent_name', 'height_cm', 'weight_kg']],
  ['consent_invitations', ['respondent_name']],
  ['prescriptions', ['facility', 'diagnosis']],
  [
    'prescription_items',
    [
      'name',
      'name_normalized',
      'strength',
      'quantity_per_dose',
      'dose_unit',
      'note',
      'total_quantity',
      'min_interval_text',
    ],
  ],
  [
    'medication_courses',
    ['name', 'name_normalized', 'strength', 'quantity_per_dose', 'dose_unit', 'user_interval_text'],
  ],
  ['reminders', ['medications']],
  ['dose_confirmations', ['confirmed_by_name']],
  ['as_needed_doses', ['quantity', 'unit']],
  ['adherence_periods', ['medication_name', 'medication_name_normalized']],
  ['lab_results', ['test_name', 'test_name_normalized', 'value', 'unit', 'reference_range', 'facility']],
  ['measurements', ['measured_time', 'systolic', 'diastolic', 'pulse', 'glucose_value', 'glucose_unit']],
  ['temperature_readings', ['celsius']],
  ['pain_issues', ['region', 'side', 'title', 'location_hmac']],
  ['pain_entries', ['level', 'note']],
  ['exercise_notes', ['name', 'prescriber', 'note']],
  ['extractions', ['payload']],
  ['source_documents', ['image_sha256']],
];

describe('E34-S2-T2: lược đồ 15 bảng + extractions + source_documents nhận ciphertext/HMAC', () => {
  let db: TestDatabase;
  let owner: pg.Client;
  const [familyId, profileId, accountId, guardianId] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];

  beforeAll(async () => {
    db = await startMigratedTestDatabase();
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    await owner.query(`INSERT INTO families(id,name) VALUES($1,'Nhà mã hóa')`, [familyId]);
    await owner.query(
      `INSERT INTO accounts(id,oidc_subject,display_name,family_id,family_role) VALUES($1,'sub-a1','Main 1',$3,'main'),($2,'sub-a2','Main 2',$3,'main')`,
      [accountId, guardianId, familyId],
    );
  });

  afterAll(async () => {
    await owner?.end();
    await db?.container.stop();
  });

  it('kiểm chứng kiểu cột text và chèn bản mã thật vào toàn bộ 15 bảng + extractions + source_documents', async () => {
    const { rows: colRows } = await owner.query<{
      table_name: string;
      column_name: string;
      data_type: string;
    }>(
      `SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema='public'`,
    );
    const typeOf = (t: string, c: string) =>
      colRows.find((r) => r.table_name === t && r.column_name === c)?.data_type;
    for (const [table, cols] of EXPECTED_TEXT_COLUMNS) {
      for (const col of cols) expect(typeOf(table, col), `${table}.${col}`).toBe('text');
    }
    const [batchId, docId] = [randomUUID(), randomUUID()];
    await owner.query(
      `INSERT INTO health_profiles(id,family_id,display_name,birth_year,consent_status,consent_source,consent_confirmed_at,consent_confirmed_by,consent_basis,consent_respondent_name)
       VALUES($1,$2,$3,$4,'confirmed','main_attested',now(),$5,'guardian',$6)`,
      [profileId, familyId, enc('profile'), enc('2020'), accountId, enc('resp')],
    );
    await owner.query(
      `INSERT INTO upload_batches(id,family_id,health_profile_id,created_by) VALUES($1,$2,$3,$4)`,
      [batchId, familyId, profileId, accountId],
    );
    await owner.query(
      `INSERT INTO source_documents(id,family_id,health_profile_id,batch_id,status,image_key,image_sha256,mime_type,size_bytes)
       VALUES($1,$2,$3,$4,'pending_review','k',$5,'application/octet-stream',128)`,
      [docId, familyId, profileId, batchId, hmac('c')],
    );
    await expect(
      owner.query(
        `INSERT INTO source_documents(id,family_id,health_profile_id,batch_id,status,image_key,image_sha256,mime_type,size_bytes)
         VALUES($1,$2,$3,$4,'pending_review','k2','not-hex','application/octet-stream',128)`,
        [randomUUID(), familyId, profileId, batchId],
      ),
    ).rejects.toMatchObject({ code: '23514', constraint: 'source_documents_image_complete' });
    const refs = await seedEncryptedClinicalTables(owner, familyId, profileId, accountId, docId);
    await seedEncryptedMonitoringTables(owner, { familyId, profileId, accountId, docId, ...refs });
  });

  it('pain_issues dùng location_hmac cho unique tracking; adherence dùng EXCLUDE gist với hmac1; trigger giám hộ tương thích birth_year enc1', async () => {
    const [loc, issueId] = [hmac('d'), randomUUID()];
    await owner.query(
      `INSERT INTO pain_issues(id,family_id,health_profile_id,region,side,title,location_hmac,status) VALUES($1,$2,$3,$4,$5,$6,$7,'tracking')`,
      [issueId, familyId, profileId, enc('r1'), enc('s1'), enc('title'), loc],
    );
    await expect(
      owner.query(
        `INSERT INTO pain_issues(id,family_id,health_profile_id,region,side,title,location_hmac,status) VALUES($1,$2,$3,$4,$5,$6,$7,'tracking')`,
        [randomUUID(), familyId, profileId, enc('r2'), enc('s2'), enc('t2'), loc],
      ),
    ).rejects.toMatchObject({ code: '23505', constraint: 'pain_issues_tracking_region_unique' });
    await owner.query(
      `INSERT INTO pain_issues(id,family_id,health_profile_id,region,side,location_hmac,status,resolved_on) VALUES($1,$2,$3,$4,$5,$6,'resolved','2026-12-01')`,
      [randomUUID(), familyId, profileId, enc('r3'), enc('s3'), loc],
    );
    await owner.query(
      `INSERT INTO pain_entries(id,family_id,pain_issue_id,health_profile_id,level,recorded_at,note) VALUES($1,$2,$3,$4,$5,now(),$6)`,
      [randomUUID(), familyId, issueId, profileId, enc('8'), enc('note')],
    );
    await owner.query(
      `INSERT INTO exercise_notes(id,family_id,pain_issue_id,health_profile_id,name,source,prescriber,start_date,note) VALUES($1,$2,$3,$4,$5,'prescribed',$6,'2026-12-01',$7)`,
      [randomUUID(), familyId, issueId, profileId, enc('ex'), enc('doc'), enc('note')],
    );
    const medHmac = hmac('e');
    await owner.query(
      `INSERT INTO adherence_periods(id,family_id,health_profile_id,medication_name,medication_name_normalized,status,from_date,to_date,recorded_by) VALUES($1,$2,$3,$4,$5,'taking','2026-12-01','2026-12-10',$6)`,
      [randomUUID(), familyId, profileId, enc('med'), medHmac, accountId],
    );
    await expect(
      owner.query(
        `INSERT INTO adherence_periods(id,family_id,health_profile_id,medication_name,medication_name_normalized,status,from_date,to_date,recorded_by) VALUES($1,$2,$3,$4,$5,'stopped','2026-12-05','2026-12-12',$6)`,
        [randomUUID(), familyId, profileId, enc('med2'), medHmac, accountId],
      ),
    ).rejects.toMatchObject({ code: '23P01', constraint: 'adherence_periods_no_overlap' });
    await owner.query(
      `INSERT INTO profile_guardians(health_profile_id,family_id,account_id) VALUES($1,$2,$3),($1,$2,$4)`,
      [profileId, familyId, accountId, guardianId],
    );
    await expect(
      owner.query(`UPDATE accounts SET health_profile_id=$1 WHERE id=$2`, [profileId, accountId]),
    ).rejects.toMatchObject({ code: '23514' });
    await owner.query('DELETE FROM profile_guardians WHERE health_profile_id=$1 AND account_id=$2', [
      profileId,
      guardianId,
    ]);
    await expect(
      owner.query('DELETE FROM profile_guardians WHERE health_profile_id=$1 AND account_id=$2', [
        profileId,
        accountId,
      ]),
    ).rejects.toMatchObject({ code: '23514' });
    await owner.query('BEGIN');
    await owner.query(`SELECT set_config('app.allow_clear_guardians', $1, true)`, [profileId]);
    await owner.query('DELETE FROM profile_guardians WHERE health_profile_id=$1 AND account_id=$2', [
      profileId,
      accountId,
    ]);
    await owner.query('COMMIT');
  });
});
