import { randomUUID } from 'node:crypto';
import type pg from 'pg';

export const testCipher = (label: string) =>
  `enc1.1.${Buffer.from(`${label}:${'x'.repeat(80)}`, 'utf8').toString('base64url')}`;

export const testHmac = (ch: string) => `hmac1.${ch.repeat(64)}`;

async function insertRow(owner: pg.Client, table: string, cols: string, values: unknown[]) {
  const params = values.map((_, i) => `$${i + 1}`).join(',');
  await owner.query(`INSERT INTO ${table}(${cols}) VALUES(${params})`, values);
}

async function seedConsentAndRx(owner: pg.Client, familyId: string, profileId: string, docId: string) {
  const [rxId, itemId] = [randomUUID(), randomUUID()];
  const [c, h, now] = [testCipher, testHmac, new Date()];
  await insertRow(
    owner,
    'consent_invitations',
    'id,family_id,profile_id,token_hash,expires_at,decision,respondent_name,basis,responded_at',
    [
      randomUUID(),
      familyId,
      profileId,
      randomUUID(),
      new Date(Date.now() + 86_400_000),
      'accepted',
      c('resp'),
      'guardian',
      now,
    ],
  );
  await insertRow(
    owner,
    'prescriptions',
    'id,family_id,health_profile_id,source_document_id,issued_date,facility,diagnosis',
    [rxId, familyId, profileId, docId, '2026-12-01', c('fac'), c('diag')],
  );
  await insertRow(
    owner,
    'prescription_items',
    'id,family_id,prescription_id,position,name,name_normalized,strength,quantity_per_dose,dose_unit,slots,duration_days,long_term,note,total_quantity,min_interval_text',
    [
      itemId,
      familyId,
      rxId,
      0,
      c('n'),
      h('a'),
      c('s'),
      c('q'),
      c('u'),
      ['as_needed'],
      5,
      false,
      c('note'),
      c('tot'),
      c('int'),
    ],
  );
  return { itemId, now };
}

export async function seedEncryptedClinicalTables(
  owner: pg.Client,
  familyId: string,
  profileId: string,
  _accountId: string,
  docId: string,
) {
  const { itemId, now } = await seedConsentAndRx(owner, familyId, profileId, docId);
  const [courseId, reminderId] = [randomUUID(), randomUUID()];
  const [c, h] = [testCipher, testHmac];
  await insertRow(
    owner,
    'medication_courses',
    'id,family_id,health_profile_id,prescription_item_id,source,name,name_normalized,strength,quantity_per_dose,dose_unit,slots,start_date,status,user_interval_text',
    [
      courseId,
      familyId,
      profileId,
      itemId,
      'prescription',
      c('n'),
      h('a'),
      c('s'),
      c('q'),
      c('u'),
      ['as_needed'],
      '2026-12-01',
      'active',
      c('uint'),
    ],
  );
  await insertRow(owner, 'reminders', 'id,family_id,health_profile_id,date,slot,scheduled_at,medications', [
    reminderId,
    familyId,
    profileId,
    '2026-12-02',
    'morning',
    now,
    c('meds'),
  ]);
  return { courseId, reminderId, now };
}

async function seedEncryptedDoseAndLabTables(
  owner: pg.Client,
  ids: {
    familyId: string;
    profileId: string;
    accountId: string;
    docId: string;
    courseId: string;
    reminderId: string;
    now: Date;
  },
) {
  const [c, h] = [testCipher, testHmac];
  const entries: Array<[string, string, unknown[]]> = [
    [
      'dose_confirmations',
      'id,family_id,health_profile_id,date,slot,reminder_id,confirmed_by_account_id,confirmed_by_name,confirmed_at',
      [
        randomUUID(),
        ids.familyId,
        ids.profileId,
        '2026-12-02',
        'morning',
        ids.reminderId,
        ids.accountId,
        c('conf'),
        ids.now,
      ],
    ],
    [
      'as_needed_doses',
      'id,family_id,health_profile_id,medication_course_id,given_at,quantity,unit',
      [randomUUID(), ids.familyId, ids.profileId, ids.courseId, ids.now, c('qty'), c('unit')],
    ],
    [
      'lab_results',
      'id,family_id,health_profile_id,source_document_id,result_date,test_name,test_name_normalized,value,unit,reference_range,facility',
      [
        randomUUID(),
        ids.familyId,
        ids.profileId,
        ids.docId,
        '2026-12-01',
        c('tn'),
        h('b'),
        c('val'),
        c('u'),
        c('ref'),
        c('fac'),
      ],
    ],
  ];
  for (const [table, cols, values] of entries) await insertRow(owner, table, cols, values);
}

async function seedEncryptedVitalsAndExtractionTables(
  owner: pg.Client,
  ids: { familyId: string; profileId: string; docId: string; now: Date },
) {
  const c = testCipher;
  const entries: Array<[string, string, unknown[]]> = [
    [
      'measurements',
      'id,family_id,health_profile_id,source_document_id,kind,measured_on,measured_time,systolic,diastolic,pulse,glucose_value,glucose_unit',
      [
        randomUUID(),
        ids.familyId,
        ids.profileId,
        ids.docId,
        'blood_pressure',
        '2026-12-01',
        c('t'),
        c('120'),
        c('80'),
        c('70'),
        c('5.5'),
        c('mmol/L'),
      ],
    ],
    [
      'temperature_readings',
      'id,family_id,health_profile_id,celsius,measured_at',
      [randomUUID(), ids.familyId, ids.profileId, c('37.5'), ids.now],
    ],
    [
      'extractions',
      'id,family_id,source_document_id,provider,model,payload,cost_usd',
      [randomUUID(), ids.familyId, ids.docId, 'openrouter', 'm', c('payload'), 0.001],
    ],
  ];
  for (const [table, cols, values] of entries) await insertRow(owner, table, cols, values);
}

export async function seedEncryptedMonitoringTables(
  owner: pg.Client,
  ids: {
    familyId: string;
    profileId: string;
    accountId: string;
    docId: string;
    courseId: string;
    reminderId: string;
    now: Date;
  },
) {
  await seedEncryptedDoseAndLabTables(owner, ids);
  await seedEncryptedVitalsAndExtractionTables(owner, ids);
}
