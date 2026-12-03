import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { painContextSchema } from '@angia/contracts';
import { TEST_HEALTH_MASTER_KEYS } from '@src/shared/test/createProfileTestDataExportDependencies.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { painJournalHttpFixture, type PainHttpFixture } from './painJournalHttpFixture.js';
import { painJournalScenario } from './painJournalScenario.js';

describe.each([false, true])('Bối cảnh thuốc qua HTTP, self=%s', (self) => {
  let t: PainHttpFixture;
  beforeAll(async () => {
    t = await painJournalHttpFixture();
  });
  afterAll(async () => t?.stop());

  it('TC-671: mặc định đúng ba liều, một đợt giao khoảng của cùng hồ sơ và đúng hợp đồng', async () => {
    const s = await painJournalScenario(t, self);
    const sibling = await t.profile(s.familyId);
    const foreign = await t.profile();
    const issue = await s.open({ firstEntry: { level: 5, recordedAt: '2026-10-10T00:00:00Z' } });
    const courseIds: string[] = [];
    for (const person of [s, sibling, foreign]) {
      const crypto = await loadTestFamilyCrypto(t.owner, person.familyId, TEST_HEALTH_MASTER_KEYS);
      for (const startDate of ['2026-10-01', '2026-11-07']) {
        const courseId = randomUUID();
        const courseAad = {
          familyId: person.familyId,
          ownerId: person.profileId,
          table: 'medication_courses',
          rowId: courseId,
        };
        await t.owner.query(
          `INSERT INTO medication_courses
          (id,family_id,health_profile_id,source,name,name_normalized,quantity_per_dose,slots,start_date,status)
          VALUES($1,$2,$3,'self_reported',$4,$5,$6,ARRAY['morning'],$7,'active')`,
          [
            courseId,
            person.familyId,
            person.profileId,
            crypto.sealColumn({ ...courseAad, column: 'name' }, 'Thuốc'),
            crypto.blindIndex('medication_courses', 'name_normalized', 'Thuốc'),
            crypto.sealColumn({ ...courseAad, column: 'quantity_per_dose' }, '1'),
            startDate,
          ],
        );
        if (person === s) courseIds.push(courseId);
        if (startDate === '2026-11-07') continue;
        const days = person === s ? ['11', '12', '13'] : ['11', '12'];
        for (const day of days) {
          const doseId = randomUUID();
          const doseAad = {
            familyId: person.familyId,
            ownerId: person.profileId,
            table: 'as_needed_doses',
            rowId: doseId,
          };
          await t.owner.query(
            `INSERT INTO as_needed_doses
            (id,family_id,health_profile_id,medication_course_id,given_at,quantity,unit)
            VALUES($1,$2,$3,$4,$5,$6,$7)`,
            [
              doseId,
              person.familyId,
              person.profileId,
              courseId,
              `2026-10-${day}T00:00:00Z`,
              crypto.sealColumn({ ...doseAad, column: 'quantity' }, '0.5'),
              crypto.sealColumn({ ...doseAad, column: 'unit' }, 'viên'),
            ],
          );
        }
      }
    }
    const raw = await (await s.send('GET', `/${issue.id}/context`, undefined, 200)).json();
    const context = painContextSchema.parse(raw);
    expect(context).toEqual(raw);
    expect(painContextSchema.parse(context)).toEqual(context);
    expect(context.from).toBe('2026-10-10');
    expect(context.to).toBe('2026-11-06');
    expect(context.courses).toHaveLength(1);
    expect(context.courses[0]!.courseId).toBe(courseIds[0]);
    expect(context.asNeededDoses).toHaveLength(3);
    expect(context.asNeededDoses.map((d: { courseId: string }) => d.courseId)).toEqual(
      Array(3).fill(courseIds[0]),
    );
    expect(Object.keys(context).sort()).toEqual(['asNeededDoses', 'courses', 'from', 'to']);
    for (const dose of context.asNeededDoses)
      expect(Object.keys(dose).sort()).toEqual(['courseId', 'givenAt', 'name', 'quantity', 'unit']);
    expect(Object.keys(context.courses[0]!).sort()).toEqual([
      'courseId',
      'endDate',
      'name',
      'startDate',
      'status',
    ]);
  });

  it('TC-672: mặc định cắt 366 ngày; 367 ngày hoặc khoảng ngược bị từ chối', async () => {
    const s = await painJournalScenario(t, self);
    const issue = await s.open({ firstEntry: { level: 4, recordedAt: '2025-10-02T00:00:00Z' } });
    const raw = await (await s.send('GET', `/${issue.id}/context`, undefined, 200)).json();
    const context = painContextSchema.parse(raw);
    expect(context).toEqual(raw);
    expect(context).toMatchObject({ from: '2025-11-06', to: '2026-11-06', asNeededDoses: [], courses: [] });
    await s.send('GET', `/${issue.id}/context?from=2025-11-06&to=2026-11-06`, undefined, 200);
    for (const query of ['from=2025-11-05&to=2026-11-06', 'from=2026-11-06&to=2026-11-05']) {
      const invalid = await s.send('GET', `/${issue.id}/context?${query}`, undefined, 422);
      expect(await invalid.json()).toMatchObject({ error: { code: 'ERR_VALIDATION' } });
    }
  });
});
