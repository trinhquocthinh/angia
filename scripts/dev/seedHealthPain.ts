import { eq } from 'drizzle-orm';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { exerciseNotes, painEntries, painIssues } from '../../apps/api/src/shared/db/schema/index.js';
import { shiftDay } from './seedHealthVitals.js';

const vnTime = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`);

const KNEE_ENTRIES = [
  { daysAgo: 20, time: '19:30', level: 7, note: 'Đi bộ nhiều buổi chiều' },
  { daysAgo: 18, time: '08:15', level: 5, note: null },
  { daysAgo: 16, time: '20:00', level: 6, note: 'Khó chịu khi bước lên bậc thang' },
  { daysAgo: 3, time: '19:00', level: 4, note: 'Sau buổi tập duỗi gối' },
  { daysAgo: 1, time: '08:30', level: 3, note: null },
] as const;

const KNEE_EXERCISES = [
  {
    name: 'Duỗi gối thẳng chân',
    source: 'prescribed' as const,
    prescriber: 'BS. Nguyễn An',
    daysAgo: 15,
    note: '3 hiệp × 10 lần mỗi sáng',
  },
  {
    name: 'Đi bộ nhẹ 20 phút',
    source: 'self' as const,
    prescriber: null,
    daysAgo: 10,
    note: 'Đi trên đường bằng phẳng',
  },
];

type Scope = { familyId: string; profileId: string; actorId: string; today: string };

async function insertKneeIssue(tx: FamilyScopedTx, s: Scope) {
  const [issue] = await tx
    .insert(painIssues)
    .values({
      familyId: s.familyId,
      healthProfileId: s.profileId,
      region: 'knee',
      side: 'left',
      title: 'Đau khi leo cầu thang',
      locationHmac: 'knee:left',
      status: 'tracking',
      createdByAccountId: s.actorId,
      updatedByAccountId: s.actorId,
    })
    .returning({ id: painIssues.id });
  await tx.insert(painEntries).values(
    KNEE_ENTRIES.map((e) => ({
      familyId: s.familyId,
      painIssueId: issue!.id,
      healthProfileId: s.profileId,
      level: String(e.level),
      recordedAt: vnTime(shiftDay(s.today, -e.daysAgo), e.time),
      note: e.note,
      createdByAccountId: s.actorId,
      updatedByAccountId: s.actorId,
    })),
  );
  await tx.insert(exerciseNotes).values(
    KNEE_EXERCISES.map((ex) => ({
      familyId: s.familyId,
      painIssueId: issue!.id,
      healthProfileId: s.profileId,
      name: ex.name,
      source: ex.source,
      prescriber: ex.prescriber,
      startDate: shiftDay(s.today, -ex.daysAgo),
      endDate: null,
      note: ex.note,
      createdByAccountId: s.actorId,
      updatedByAccountId: s.actorId,
    })),
  );
  return issue!.id;
}

async function insertShoulderIssue(tx: FamilyScopedTx, s: Scope) {
  const [shoulder] = await tx
    .insert(painIssues)
    .values({
      familyId: s.familyId,
      healthProfileId: s.profileId,
      region: 'shoulder',
      side: 'right',
      title: 'Mỏi khi ngủ dậy',
      locationHmac: 'shoulder:right',
      status: 'tracking',
      createdByAccountId: s.actorId,
      updatedByAccountId: s.actorId,
    })
    .returning({ id: painIssues.id });
  await tx.insert(painEntries).values([
    {
      familyId: s.familyId,
      painIssueId: shoulder!.id,
      healthProfileId: s.profileId,
      level: '4',
      recordedAt: vnTime(shiftDay(s.today, -6), '07:45'),
      note: null,
      createdByAccountId: s.actorId,
      updatedByAccountId: s.actorId,
    },
    {
      familyId: s.familyId,
      painIssueId: shoulder!.id,
      healthProfileId: s.profileId,
      level: '3',
      recordedAt: vnTime(shiftDay(s.today, -2), '08:10'),
      note: null,
      createdByAccountId: s.actorId,
      updatedByAccountId: s.actorId,
    },
  ]);
}

async function insertResolvedBackIssue(tx: FamilyScopedTx, s: Scope) {
  const [back] = await tx
    .insert(painIssues)
    .values({
      familyId: s.familyId,
      healthProfileId: s.profileId,
      region: 'lower_back',
      side: 'center',
      title: 'Đau mỏi thắt lưng',
      locationHmac: 'lower_back:center',
      status: 'resolved',
      resolvedOn: shiftDay(s.today, -10),
      createdByAccountId: s.actorId,
      updatedByAccountId: s.actorId,
    })
    .returning({ id: painIssues.id });
  await tx.insert(painEntries).values({
    familyId: s.familyId,
    painIssueId: back!.id,
    healthProfileId: s.profileId,
    level: '5',
    recordedAt: vnTime(shiftDay(s.today, -25), '18:00'),
    note: 'Ngồi lâu trong ngày',
    createdByAccountId: s.actorId,
    updatedByAccountId: s.actorId,
  });
}

export async function seedPainJournal(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  actorId: string,
  today: string,
) {
  const existing = await tx
    .select({ id: painIssues.id })
    .from(painIssues)
    .where(eq(painIssues.healthProfileId, profileId));
  if (existing.length > 0) return existing[0]!.id;
  const scope: Scope = { familyId, profileId, actorId, today };
  const primaryId = await insertKneeIssue(tx, scope);
  await insertShoulderIssue(tx, scope);
  await insertResolvedBackIssue(tx, scope);
  return primaryId;
}
