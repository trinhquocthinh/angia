import { randomUUID } from 'node:crypto';
import { TEST_HEALTH_MASTER_KEYS } from './createProfileTestDataExportDependencies.js';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';
import { createRevisitFixture } from './createRevisitFixture.js';
import type { ProfileTestApp } from './startProfileTestApp.js';

type TimelineCrypto = Awaited<ReturnType<typeof loadTestFamilyCrypto>>;

async function insertTimelineAdherence(
  t: ProfileTestApp,
  crypto: TimelineCrypto,
  f: { familyId: string; profile: { id: string }; main: { accountId: string } },
) {
  const adherenceId = randomUUID();
  await t.owner.query(
    `INSERT INTO adherence_periods
    (id,family_id,health_profile_id,medication_name,medication_name_normalized,status,from_date,recorded_by)
    VALUES ($4,$1,$2,$5,$6,'taking','2026-10-30',$3)`,
    [
      f.familyId,
      f.profile.id,
      f.main.accountId,
      adherenceId,
      crypto.sealColumn(
        {
          familyId: f.familyId,
          ownerId: f.profile.id,
          table: 'adherence_periods',
          rowId: adherenceId,
          column: 'medication_name',
        },
        'Thuốc A',
      ),
      crypto.blindIndex('adherence_periods', 'medication_name_normalized', 'Thuốc A'),
    ],
  );
}

async function seedTimelineMedicationRows(
  t: ProfileTestApp,
  crypto: TimelineCrypto,
  f: { familyId: string; profile: { id: string }; main: { accountId: string } },
  prescriptionId: string,
) {
  const [itemId, courseId] = [randomUUID(), randomUUID()];
  const itemAad = {
    familyId: f.familyId,
    ownerId: prescriptionId,
    table: 'prescription_items',
    rowId: itemId,
  };
  await t.owner.query(
    `INSERT INTO prescription_items
    (id,family_id,prescription_id,position,name,name_normalized,strength,quantity_per_dose,dose_unit,slots,duration_days,long_term)
    VALUES ($1,$2,$3,0,$4,$5,$6,$7,$8,ARRAY['morning'],7,false)`,
    [
      itemId,
      f.familyId,
      prescriptionId,
      crypto.sealColumn({ ...itemAad, column: 'name' }, 'Thuốc A'),
      crypto.blindIndex('prescription_items', 'name_normalized', 'Thuốc A'),
      crypto.sealColumn({ ...itemAad, column: 'strength' }, '5mg'),
      crypto.sealColumn({ ...itemAad, column: 'quantity_per_dose' }, '1'),
      crypto.sealColumn({ ...itemAad, column: 'dose_unit' }, 'viên'),
    ],
  );
  const courseAad = {
    familyId: f.familyId,
    ownerId: f.profile.id,
    table: 'medication_courses',
    rowId: courseId,
  };
  await t.owner.query(
    `INSERT INTO medication_courses
    (id,family_id,health_profile_id,prescription_item_id,source,name,name_normalized,quantity_per_dose,dose_unit,slots,start_date,end_date,status)
    VALUES ($1,$2,$3,$4,'prescription',$5,$6,$7,$8,ARRAY['morning'],'2026-10-01','2026-10-29','stopped')`,
    [
      courseId,
      f.familyId,
      f.profile.id,
      itemId,
      crypto.sealColumn({ ...courseAad, column: 'name' }, 'Thuốc A'),
      crypto.blindIndex('medication_courses', 'name_normalized', 'Thuốc A'),
      crypto.sealColumn({ ...courseAad, column: 'quantity_per_dose' }, '1'),
      crypto.sealColumn({ ...courseAad, column: 'dose_unit' }, 'viên'),
    ],
  );
  await insertTimelineAdherence(t, crypto, f);
  return { itemId, courseId };
}

// Bản ghi nhập tay và nguồn chưa duyệt dùng để kiểm riêng bộ lọc của timeline.
export async function seedTimelineData(t: ProfileTestApp) {
  const f = await createRevisitFixture(t);
  const crypto = await loadTestFamilyCrypto(t.owner, f.familyId, TEST_HEALTH_MASTER_KEYS);
  const prescriptionId = await f.add('2026-10-30', '2026-10-01');
  const { itemId, courseId } = await seedTimelineMedicationRows(t, crypto, f, prescriptionId);
  const measure = async (time: string | null, date = '2026-10-30', documentId: string | null = null) => {
    const id = randomUUID();
    const aad = { familyId: f.familyId, ownerId: f.profile.id, table: 'measurements', rowId: id };
    await t.owner.query(
      `INSERT INTO measurements
      (id,family_id,health_profile_id,kind,measured_on,measured_time,systolic,diastolic,manual_without_source,source_document_id)
      VALUES ($1,$2,$3,'blood_pressure',$4,$5,$6,$7,$8,$9)`,
      [
        id,
        f.familyId,
        f.profile.id,
        date,
        time === null ? null : crypto.sealColumn({ ...aad, column: 'measured_time' }, time),
        crypto.sealColumn({ ...aad, column: 'systolic' }, '120'),
        crypto.sealColumn({ ...aad, column: 'diastolic' }, '80'),
        !documentId,
        documentId,
      ],
    );
    return id;
  };
  const labs = async (created: string, documentId: string | null = null) => {
    const ids = [randomUUID(), randomUUID()].sort();
    for (const [i, id] of ids.entries()) {
      const aad = { familyId: f.familyId, ownerId: f.profile.id, table: 'lab_results', rowId: id };
      const testName = `Chỉ số ${i}`;
      await t.owner.query(
        `INSERT INTO lab_results
      (id,family_id,health_profile_id,result_date,test_name,test_name_normalized,value,unit,facility,created_at,manual_without_source,source_document_id)
      VALUES ($1,$2,$3,'2026-10-30',$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          id,
          f.familyId,
          f.profile.id,
          crypto.sealColumn({ ...aad, column: 'test_name' }, testName),
          crypto.blindIndex('lab_results', 'test_name_normalized', testName),
          crypto.sealColumn({ ...aad, column: 'value' }, '5'),
          crypto.sealColumn({ ...aad, column: 'unit' }, 'mmol/L'),
          crypto.sealColumn({ ...aad, column: 'facility' }, 'Phòng khám A'),
          created,
          !documentId,
          documentId,
        ],
      );
    }
    return documentId ?? ids[0]!;
  };
  return { ...f, prescriptionId, itemId, courseId, measure, labs, path: `${f.base}/timeline` };
}
