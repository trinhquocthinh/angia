import { createHash, createSecretKey, randomUUID } from 'node:crypto';
import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_EXPORT_DEK_VERSION,
  buildAngiae01ExportAadPrefix,
  buildAngiae01ObjectAadPrefix,
  encryptBytesToAngiae01,
  generateExportDek,
  generateFamilyDek,
  wrapExportDek,
  wrapFamilyDek,
  type FamilyEnvelopeCrypto,
  type HealthMasterKeyRing,
} from '@angia/crypto';
import type pg from 'pg';
import { provisionFamilyKeys } from '@src/ops/provisionFamilyKeys.js';
import { withKeyAdminTransaction } from '@src/ops/keyAdminSession.js';
import type { createOpsTestS3Client } from './createOpsTestS3Client.js';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';

export async function simulatePartialDekRotation(
  owner: pg.Client,
  ring: HealthMasterKeyRing,
  familyId: string,
  fromVersion: number,
  toVersion: number,
) {
  await withKeyAdminTransaction(owner, async ({ client: tx, setFamilyScope }) => {
    await setFamilyScope(familyId);
    await tx.query(
      `UPDATE public.family_data_keys SET state='decrypt_only', rotated_at=now() WHERE family_id=$1 AND dek_version=$2`,
      [familyId, fromVersion],
    );
    const dek = generateFamilyDek();
    try {
      const wrapped = wrapFamilyDek(ring, { familyId, dekVersion: toVersion, dek });
      await tx.query(
        `INSERT INTO public.family_data_keys(family_id,dek_version,state,wrapping_mode,kek_id,wrapped_dek)
         VALUES($1,$2,'active','server_kek_v1',$3,$4)`,
        [familyId, toVersion, wrapped.kekId, wrapped.wrappedDek],
      );
    } finally {
      dek.fill(0);
    }
  });
}

async function insertProfileAndClinical(
  owner: pg.Client,
  crypto: FamilyEnvelopeCrypto,
  ids: { familyId: string; profileId: string; rxId: string; itemId: string; issueId: string },
) {
  const { familyId, profileId, rxId, itemId, issueId } = ids;
  const seal = (table: string, ownerId: string, rowId: string, column: string, val: string) =>
    crypto.sealColumn({ familyId, ownerId, table, rowId, column }, val);

  await owner.query(`INSERT INTO health_profiles(id,family_id,display_name,birth_year) VALUES($1,$2,$3,$4)`, [
    profileId,
    familyId,
    seal('health_profiles', profileId, profileId, 'display_name', 'Mẹ Lan'),
    seal('health_profiles', profileId, profileId, 'birth_year', '1958'),
  ]);
  await owner.query(
    `INSERT INTO prescriptions(id,family_id,health_profile_id,issued_date,facility,diagnosis,manual_without_source)
     VALUES($1,$2,$3,'2026-12-01',$4,$5,true)`,
    [
      rxId,
      familyId,
      profileId,
      seal('prescriptions', profileId, rxId, 'facility', 'BV Bạch Mai'),
      seal('prescriptions', profileId, rxId, 'diagnosis', 'Tăng huyết áp'),
    ],
  );
  await owner.query(
    `INSERT INTO prescription_items(id,family_id,prescription_id,position,name,name_normalized,quantity_per_dose,dose_unit,slots,duration_days,long_term)
     VALUES($1,$2,$3,0,$4,$5,$6,$7,ARRAY['morning']::text[],30,false)`,
    [
      itemId,
      familyId,
      rxId,
      seal('prescription_items', rxId, itemId, 'name', 'Amlodipin 5mg'),
      crypto.blindIndex('prescription_items', 'name_normalized', 'Amlodipin 5mg'),
      seal('prescription_items', rxId, itemId, 'quantity_per_dose', '1'),
      seal('prescription_items', rxId, itemId, 'dose_unit', 'viên'),
    ],
  );
  await owner.query(
    `INSERT INTO pain_issues(id,family_id,health_profile_id,region,side,title,location_hmac,status)
     VALUES($1,$2,$3,$4,$5,$6,$7,'tracking')`,
    [
      issueId,
      familyId,
      profileId,
      seal('pain_issues', profileId, issueId, 'region', 'knee'),
      seal('pain_issues', profileId, issueId, 'side', 'left'),
      seal('pain_issues', profileId, issueId, 'title', 'Đau gối'),
      crypto.blindIndex('pain_issues', 'location_hmac', 'knee:left'),
    ],
  );
}

async function insertDocumentObject(
  owner: pg.Client,
  s3: ReturnType<typeof createOpsTestS3Client>,
  crypto: FamilyEnvelopeCrypto,
  ids: { familyId: string; profileId: string; accountId: string; docId: string },
) {
  const { familyId, profileId, accountId, docId } = ids;
  const imgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const imgKey = `families/${familyId}/profiles/${profileId}/documents/${docId}/images/a.jpg`;
  const imgSha = createHash('sha256').update(imgBytes).digest('hex');
  const batchId = randomUUID();
  await owner.query(
    `INSERT INTO upload_batches(id,family_id,health_profile_id,created_by) VALUES($1,$2,$3,$4)`,
    [batchId, familyId, profileId, accountId],
  );
  await owner.query(
    `INSERT INTO source_documents(id,family_id,health_profile_id,batch_id,status,document_date,image_key,image_sha256,mime_type,size_bytes)
     VALUES($1,$2,$3,$4,'approved','2026-12-01',$5,$6,'image/jpeg',$7)`,
    [
      docId,
      familyId,
      profileId,
      batchId,
      imgKey,
      crypto.sha256BlindIndex('source_documents', 'image_sha256', imgSha),
      imgBytes.byteLength,
    ],
  );
  s3.objects.set(imgKey, {
    body: encryptBytesToAngiae01(
      {
        dekVersion: 1,
        key: crypto.activeSubkeys.objKey,
        aadPrefixBytes: buildAngiae01ObjectAadPrefix(familyId, imgKey),
      },
      imgBytes,
    ),
    contentType: ANGIAE01_CONTENT_TYPE,
  });
  return { imgKey, imgBytes };
}

async function insertExportObject(
  owner: pg.Client,
  s3: ReturnType<typeof createOpsTestS3Client>,
  ring: HealthMasterKeyRing,
  ids: { accountId: string; exportId: string },
) {
  const { accountId, exportId } = ids;
  const exportKey = `exports/${exportId}.zip`;
  const exportDek = generateExportDek();
  const wrappedExp = wrapExportDek(ring, { exportId, dek: exportDek });
  const zipBytes = Buffer.from('PK\x03\x04zip-secret-content');
  await owner.query(
    `INSERT INTO data_exports(id,account_id,status,object_key,expires_at,kek_id,wrapped_key)
     VALUES($1,$2,'ready',$3,now()+interval '24 hours',$4,$5)`,
    [exportId, accountId, exportKey, wrappedExp.kekId, wrappedExp.wrappedKey],
  );
  s3.objects.set(exportKey, {
    body: encryptBytesToAngiae01(
      {
        dekVersion: ANGIAE01_EXPORT_DEK_VERSION,
        key: createSecretKey(exportDek),
        aadPrefixBytes: buildAngiae01ExportAadPrefix(exportId, exportKey),
      },
      zipBytes,
    ),
    contentType: ANGIAE01_CONTENT_TYPE,
  });
  return { exportKey, zipBytes };
}

export async function seedOpsFamilyFixtures(
  owner: pg.Client,
  s3: ReturnType<typeof createOpsTestS3Client>,
  ring: HealthMasterKeyRing,
  name: string,
) {
  const [familyId, profileId, accountId, docId, rxId, itemId, issueId, exportId] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ] as const;
  await owner.query('INSERT INTO families(id,name) VALUES($1,$2)', [familyId, name]);
  await provisionFamilyKeys(owner, ring);
  const crypto = await loadTestFamilyCrypto(owner, familyId, ring);
  await owner.query(
    `INSERT INTO accounts(id,oidc_subject,display_name,family_id,family_role) VALUES($1::uuid,$1::text,'Chủ',$2,'main')`,
    [accountId, familyId],
  );
  await owner.query(`UPDATE families SET owner_account_id=$2 WHERE id=$1`, [familyId, accountId]);
  await insertProfileAndClinical(owner, crypto, { familyId, profileId, rxId, itemId, issueId });
  const docObj = await insertDocumentObject(owner, s3, crypto, { familyId, profileId, accountId, docId });
  const expObj = await insertExportObject(owner, s3, ring, { accountId, exportId });
  return { familyId, profileId, accountId, rxId, itemId, exportId, ...docObj, ...expObj };
}
