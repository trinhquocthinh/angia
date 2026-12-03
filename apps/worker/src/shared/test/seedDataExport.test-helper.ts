import { randomUUID } from 'node:crypto';
import {
  buildAngiae01ObjectAadPrefix,
  buildFamilyEnvelopeFromRows,
  encryptBytesToAngiae01,
  generateFamilyDek,
  wrapFamilyDek,
  type FamilyEnvelopeCrypto,
  type HealthMasterKeyRing,
  type StoredFamilyDataKeyRow,
} from '@angia/crypto';
import type pg from 'pg';

async function ensureFamilyCrypto(
  owner: pg.Client,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
): Promise<FamilyEnvelopeCrypto> {
  const dek = generateFamilyDek();
  try {
    const wrapped = wrapFamilyDek(masterKeys, { familyId, dekVersion: 1, dek });
    await owner.query(
      `INSERT INTO family_data_keys(family_id, dek_version, state, wrapping_mode, kek_id, wrapped_dek)
       VALUES ($1, 1, 'active', 'server_kek_v1', $2, $3) ON CONFLICT DO NOTHING`,
      [familyId, wrapped.kekId, wrapped.wrappedDek],
    );
  } finally {
    dek.fill(0);
  }
  const { rows } = await owner.query<StoredFamilyDataKeyRow>(
    `SELECT family_id AS "familyId", dek_version AS "dekVersion", state,
            wrapping_mode AS "wrappingMode", kek_id AS "kekId", wrapped_dek AS "wrappedDek"
       FROM family_data_keys WHERE family_id = $1 ORDER BY dek_version ASC`,
    [familyId],
  );
  return buildFamilyEnvelopeFromRows(masterKeys, familyId, rows);
}

export function encryptTestS3Image(crypto: FamilyEnvelopeCrypto, objectKey: string, plain: string): Buffer {
  return encryptBytesToAngiae01(
    {
      dekVersion: crypto.activeVersion,
      key: crypto.activeSubkeys.objKey,
      aadPrefixBytes: buildAngiae01ObjectAadPrefix(crypto.familyId, objectKey),
    },
    Buffer.from(plain),
  );
}

export async function seedDataExport(owner: pg.Client, masterKeys: HealthMasterKeyRing) {
  const familyId = randomUUID();
  const otherFamilyId = randomUUID();
  await owner.query(`INSERT INTO families(id,name) VALUES ($1,'Nhà chính'),($2,'Nhà khác')`, [
    familyId,
    otherFamilyId,
  ]);
  const mainCrypto = await ensureFamilyCrypto(owner, familyId, masterKeys);
  const otherCrypto = await ensureFamilyCrypto(owner, otherFamilyId, masterKeys);
  const mother = await seedProfile(owner, mainCrypto, 'me_marker', true);
  const father = await seedProfile(owner, mainCrypto, 'bo_marker', true);
  const child = await seedProfile(owner, mainCrypto, 'be_marker', false);
  const foreign = await seedProfile(owner, otherCrypto, 'f2_marker', false);
  const versionId = randomUUID();
  await owner.query(
    `INSERT INTO legal_document_versions(id,kind,version,published_at,material,content_path,sha256)
    VALUES ($1,'terms',$3,now(),false,'terms.md',$2)`,
    [versionId, 'a'.repeat(64), versionId],
  );
  for (const profile of [mother, father]) {
    await owner.query(`INSERT INTO legal_acceptances(id,account_ref,version_id) VALUES ($1,$2,$3)`, [
      randomUUID(),
      profile.legalRef,
      versionId,
    ]);
  }
  await owner.query(`INSERT INTO account_credentials(account_id,password_hash) VALUES ($1,$2)`, [
    mother.accountId,
    '$argon2id$v=19$m=65536,t=3,p=1$c2FsdA$c2VjcmV0',
  ]);
  return { familyId, otherFamilyId, mother, father, child, foreign, versionId, mainCrypto, otherCrypto };
}

async function seedProfile(owner: pg.Client, crypto: FamilyEnvelopeCrypto, marker: string, linked: boolean) {
  const familyId = crypto.familyId;
  const id = randomUUID();
  const accountId = randomUUID();
  const legalRef = randomUUID();
  const documentId = randomUUID();
  const uploadedId = randomUUID();
  const key = `families/${familyId}/profiles/${id}/documents/${documentId}/sanitized.jpg`;
  await owner.query(
    `INSERT INTO accounts(id,display_name,username_normalized,email,family_id,family_role,legal_ref)
    VALUES ($1,$2,$2,$3,$4,'main',$5)`,
    [accountId, marker, `${marker}@example.test`, familyId, legalRef],
  );
  await owner.query(`INSERT INTO health_profiles(id,family_id,display_name) VALUES ($1,$2,$3)`, [
    id,
    familyId,
    crypto.sealColumn(
      { familyId, ownerId: id, table: 'health_profiles', rowId: id, column: 'display_name' },
      marker,
    ),
  ]);
  if (linked) await owner.query(`UPDATE accounts SET health_profile_id=$2 WHERE id=$1`, [accountId, id]);
  const batchId = randomUUID();
  await owner.query(
    `INSERT INTO upload_batches(id,family_id,health_profile_id,created_by) VALUES ($1,$2,$3,$4)`,
    [batchId, familyId, id, accountId],
  );
  await owner.query(
    `INSERT INTO source_documents(id,family_id,health_profile_id,batch_id,status,image_key,image_sha256,mime_type,size_bytes)
    VALUES ($1,$2,$3,$4,'pending_review',$5,$6,'image/jpeg',3),
    ($7,$2,$3,$4,'uploaded',$8,NULL,'image/jpeg',3)`,
    [
      documentId,
      familyId,
      id,
      batchId,
      key,
      crypto.sha256BlindIndex('source_documents', 'image_sha256', 'b'.repeat(64)),
      uploadedId,
      `families/${familyId}/profiles/${id}/documents/${uploadedId}/upload.jpg`,
    ],
  );
  await seedClinicalRows(owner, crypto, id, marker);
  return { id, familyId, accountId, legalRef, documentId, uploadedId, key, marker };
}

async function seedClinicalRows(
  owner: pg.Client,
  crypto: FamilyEnvelopeCrypto,
  profileId: string,
  marker: string,
) {
  await seedRxAndVitals(owner, crypto, profileId, marker);
  await seedLabAndPain(owner, crypto, profileId, marker);
}

async function seedRxAndVitals(
  owner: pg.Client,
  crypto: FamilyEnvelopeCrypto,
  profileId: string,
  marker: string,
) {
  const familyId = crypto.familyId;
  const seal = (ownerId: string, table: string, rowId: string, column: string, val: string) =>
    crypto.sealColumn({ familyId, ownerId, table, rowId, column }, val);
  const prescriptionId = randomUUID();
  await owner.query(
    `INSERT INTO prescriptions(id,family_id,health_profile_id,issued_date,facility,manual_without_source) VALUES ($1,$2,$3,'2026-11-01',$4,true)`,
    [
      prescriptionId,
      familyId,
      profileId,
      seal(profileId, 'prescriptions', prescriptionId, 'facility', marker),
    ],
  );
  const itemId = randomUUID();
  await owner.query(
    `INSERT INTO prescription_items(id,family_id,prescription_id,position,name,name_normalized,quantity_per_dose,slots,long_term)
    VALUES ($1,$2,$3,1,$4,$5,$6,ARRAY['morning'],true)`,
    [
      itemId,
      familyId,
      prescriptionId,
      seal(prescriptionId, 'prescription_items', itemId, 'name', marker),
      crypto.blindIndex('prescription_items', 'name_normalized', marker),
      seal(prescriptionId, 'prescription_items', itemId, 'quantity_per_dose', '1'),
    ],
  );
  const tempId = randomUUID();
  await owner.query(
    `INSERT INTO temperature_readings(id,family_id,health_profile_id,celsius,measured_at) VALUES ($1,$2,$3,$4,now())`,
    [tempId, familyId, profileId, seal(profileId, 'temperature_readings', tempId, 'celsius', '37.1')],
  );
  const measId = randomUUID();
  await owner.query(
    `INSERT INTO measurements(id,family_id,health_profile_id,kind,measured_on,glucose_value,glucose_unit,manual_without_source)
    VALUES ($1,$2,$3,'blood_glucose','2026-11-01',$4,$5,true)`,
    [
      measId,
      familyId,
      profileId,
      seal(profileId, 'measurements', measId, 'glucose_value', '5.7'),
      seal(profileId, 'measurements', measId, 'glucose_unit', 'mmol/L'),
    ],
  );
}

async function seedLabAndPain(
  owner: pg.Client,
  crypto: FamilyEnvelopeCrypto,
  profileId: string,
  marker: string,
) {
  const familyId = crypto.familyId;
  const seal = (table: string, rowId: string, column: string, val: string) =>
    crypto.sealColumn({ familyId, ownerId: profileId, table, rowId, column }, val);
  const labId = randomUUID();
  await owner.query(
    `INSERT INTO lab_results(id,family_id,health_profile_id,result_date,test_name,test_name_normalized,value,manual_without_source)
    VALUES ($1,$2,$3,'2026-11-01',$4,$5,$6,true)`,
    [
      labId,
      familyId,
      profileId,
      seal('lab_results', labId, 'test_name', marker),
      crypto.blindIndex('lab_results', 'test_name_normalized', marker),
      seal('lab_results', labId, 'value', '6.4'),
    ],
  );
  const painId = randomUUID();
  await owner.query(
    `INSERT INTO pain_issues(id,family_id,health_profile_id,region,side,title,location_hmac,status)
    VALUES ($1,$2,$3,$4,$5,$6,$7,'tracking')`,
    [
      painId,
      familyId,
      profileId,
      seal('pain_issues', painId, 'region', 'knee'),
      seal('pain_issues', painId, 'side', 'left'),
      seal('pain_issues', painId, 'title', marker),
      crypto.blindIndex('pain_issues', 'location_hmac', 'knee:left'),
    ],
  );
  const entryId = randomUUID();
  await owner.query(
    `INSERT INTO pain_entries(id,family_id,health_profile_id,pain_issue_id,level,recorded_at,note) VALUES ($1,$2,$3,$4,$5,now(),$6)`,
    [
      entryId,
      familyId,
      profileId,
      painId,
      seal('pain_entries', entryId, 'level', '5'),
      seal('pain_entries', entryId, 'note', marker),
    ],
  );
  const exerciseId = randomUUID();
  await owner.query(
    `INSERT INTO exercise_notes(id,family_id,health_profile_id,pain_issue_id,name,source,start_date) VALUES ($1,$2,$3,$4,$5,'self','2026-11-01')`,
    [exerciseId, familyId, profileId, painId, seal('exercise_notes', exerciseId, 'name', marker)],
  );
}
