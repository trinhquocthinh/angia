import { randomUUID } from 'node:crypto';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';
import type { ProfileTestApp } from './startProfileTestApp.js';

// TC-715: 2 lần ghi (một lần qua nửa đêm UTC→VN), đóng, mở lại, 1 bài tập.
export async function seedTimelinePainData(t: ProfileTestApp, f: { familyId: string; profileId: string }) {
  const [issueId, earlyEntryId, lateEntryId, resolvedId, reopenedId, exerciseId] = Array.from(
    { length: 6 },
    () => randomUUID(),
  ) as [string, string, string, string, string, string];
  const crypto = await loadTestFamilyCrypto(t.owner, f.familyId, t.masterKeys);
  const seal = (table: string, rowId: string, column: string, val: string) =>
    crypto.sealColumn({ familyId: f.familyId, ownerId: f.profileId, table, rowId, column }, val);

  const scope = [f.familyId, f.profileId, issueId];
  await t.owner.query(
    `INSERT INTO pain_issues(id,family_id,health_profile_id,region,side,location_hmac,status)
     VALUES ($3,$1,$2,$4,$5,$6,'tracking')`,
    [
      ...scope,
      seal('pain_issues', issueId, 'region', 'knee'),
      seal('pain_issues', issueId, 'side', 'left'),
      crypto.blindIndex('pain_issues', 'location_hmac', 'knee:left'),
    ],
  );
  await t.owner.query(
    `INSERT INTO pain_entries(id,family_id,health_profile_id,pain_issue_id,level,recorded_at,note)
     VALUES ($4,$1,$2,$3,$6,'2026-10-29T17:30:59Z',NULL),($5,$1,$2,$3,$7,'2026-10-31T03:15:00Z',$8)`,
    [
      ...scope,
      earlyEntryId,
      lateEntryId,
      seal('pain_entries', earlyEntryId, 'level', '4'),
      seal('pain_entries', lateEntryId, 'level', '6'),
      seal('pain_entries', lateEntryId, 'note', 'Sau khi leo cầu thang'),
    ],
  );
  await t.owner.query(
    `INSERT INTO pain_issue_status_events(id,family_id,health_profile_id,pain_issue_id,kind,on_date)
     VALUES ($4,$1,$2,$3,'resolved','2026-10-31'),($5,$1,$2,$3,'reopened','2026-11-01')`,
    [...scope, resolvedId, reopenedId],
  );
  await t.owner.query(
    `INSERT INTO exercise_notes(id,family_id,health_profile_id,pain_issue_id,name,source,prescriber,start_date)
     VALUES ($4,$1,$2,$3,$5,'prescribed',$6,'2026-10-30')`,
    [
      ...scope,
      exerciseId,
      seal('exercise_notes', exerciseId, 'name', 'Duỗi gối'),
      seal('exercise_notes', exerciseId, 'prescriber', 'BS. Lan'),
    ],
  );
  return {
    issueId,
    earlyEntryId,
    lateEntryId,
    resolvedId,
    reopenedId,
    exerciseId,
  };
}
