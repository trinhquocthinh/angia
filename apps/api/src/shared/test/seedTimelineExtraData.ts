import { randomUUID } from 'node:crypto';
import { TEST_HEALTH_MASTER_KEYS } from './createProfileTestDataExportDependencies.js';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';
import type { ProfileTestApp } from './startProfileTestApp.js';

type ExtraCrypto = Awaited<ReturnType<typeof loadTestFamilyCrypto>>;

async function seedExtraAsNeededCourse(
  t: ProfileTestApp,
  crypto: ExtraCrypto,
  f: { familyId: string; profile: { id: string }; prescriptionId: string },
  itemId: string,
  courseId: string,
) {
  await t.owner.query(
    `INSERT INTO prescription_items
      (id,family_id,prescription_id,position,name,name_normalized,slots,duration_days,long_term)
     VALUES ($1,$2,$3,1,$4,$5,ARRAY['as_needed'],31,false)`,
    [
      itemId,
      f.familyId,
      f.prescriptionId,
      crypto.sealColumn(
        {
          familyId: f.familyId,
          ownerId: f.prescriptionId,
          table: 'prescription_items',
          rowId: itemId,
          column: 'name',
        },
        'Paracetamol',
      ),
      crypto.blindIndex('prescription_items', 'name_normalized', 'Paracetamol'),
    ],
  );
  await t.owner.query(
    `INSERT INTO medication_courses
      (id,family_id,health_profile_id,prescription_item_id,source,name,name_normalized,slots,start_date,end_date,status)
     VALUES ($1,$2,$3,$4,'prescription',$5,$6,ARRAY['as_needed'],'2026-10-01','2026-10-31','active')`,
    [
      courseId,
      f.familyId,
      f.profile.id,
      itemId,
      crypto.sealColumn(
        {
          familyId: f.familyId,
          ownerId: f.profile.id,
          table: 'medication_courses',
          rowId: courseId,
          column: 'name',
        },
        'Paracetamol',
      ),
      crypto.blindIndex('medication_courses', 'name_normalized', 'Paracetamol'),
    ],
  );
}

// Hai nguồn E15 tại cùng phút với số đo; UTC ngày trước đã sang ngày 30 ở Việt Nam.
export async function seedTimelineExtraData(
  t: ProfileTestApp,
  f: { familyId: string; profile: { id: string }; prescriptionId: string },
) {
  const [itemId, courseId, doseId, temperatureId] = Array.from({ length: 4 }, () => randomUUID()) as [
    string,
    string,
    string,
    string,
  ];
  const crypto = await loadTestFamilyCrypto(t.owner, f.familyId, TEST_HEALTH_MASTER_KEYS);
  await seedExtraAsNeededCourse(t, crypto, f, itemId, courseId);
  const sealDose = (col: string, val: string) =>
    crypto.sealColumn(
      { familyId: f.familyId, ownerId: f.profile.id, table: 'as_needed_doses', rowId: doseId, column: col },
      val,
    );
  await t.owner.query(
    `INSERT INTO as_needed_doses(id,family_id,health_profile_id,medication_course_id,given_at,quantity,unit)
     VALUES ($1,$2,$3,$4,'2026-10-30T02:00:59Z',$5,$6)`,
    [doseId, f.familyId, f.profile.id, courseId, sealDose('quantity', '0.5'), sealDose('unit', 'gói')],
  );
  await t.owner.query(
    `INSERT INTO temperature_readings(id,family_id,health_profile_id,celsius,measured_at)
     VALUES ($1,$2,$3,$4,'2026-10-30T02:00:01Z')`,
    [
      temperatureId,
      f.familyId,
      f.profile.id,
      crypto.sealColumn(
        {
          familyId: f.familyId,
          ownerId: f.profile.id,
          table: 'temperature_readings',
          rowId: temperatureId,
          column: 'celsius',
        },
        '38.5',
      ),
    ],
  );
  return { courseId, doseId, temperatureId };
}
