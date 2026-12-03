import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, asc, eq, exists, gte, inArray, lte, or, sql } from 'drizzle-orm';
import { bodyRegions } from '@angia/contracts';
import {
  openExerciseNoteFields,
  openPainEntryFields,
  openPainIssueFields,
} from '@src/features/painJournal/infrastructure/painCrypto.js';
import { readPainActors } from '@src/features/painJournal/infrastructure/readPainActors.js';
import { exerciseNotes, painEntries, painIssues } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { VisitSummaryPainIssue } from '../domain/VisitSummary.js';

type Scope = { tx: FamilyScopedTx; familyId: string; profileId: string; from: string; to: string };
type IssueRow = Omit<VisitSummaryPainIssue, 'entries' | 'exercises'> & { id: string };

const regionOrder: string[] = Object.keys(bodyRegions);
const sideOrder: string[] = ['left', 'right', 'center'];

// Ngày của lần ghi tính theo giờ Việt Nam, như dòng thời gian (SPEC-049).
const entryInRange = ({ familyId, from, to }: Scope) =>
  and(
    eq(painEntries.familyId, familyId),
    sql`(${painEntries.recordedAt} AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ${from}::date AND ${to}::date`,
  );

// BR-064: vấn đề đang tracking (trạng thái hiện tại = tại ngày tạo) cộng vấn đề có lần ghi trong [from, to].
// Thứ tự: tracking trước, rồi vùng theo danh mục bodyRegions sau khi giải mã, rồi bên.
export async function listSummaryPainIssues(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  from: string,
  to: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<VisitSummaryPainIssue[]> {
  const scope = { tx, familyId, profileId, from, to };
  const issues = await readIssues(scope, crypto);
  if (issues.length === 0) return [];
  const ids = issues.map((issue) => issue.id);
  const [entries, exercises] = [
    await readEntries(scope, ids, crypto),
    await readExercises(scope, ids, crypto),
  ];
  return issues.sort(compareIssues).map(({ id, ...issue }) => ({
    ...issue,
    entries: entries.filter((entry) => entry.issueId === id).map(({ issueId: _, ...entry }) => entry),
    exercises: exercises.filter((item) => item.issueId === id).map(({ issueId: _, ...item }) => item),
  }));
}

async function readIssues(scope: Scope, crypto: FamilyEnvelopeCrypto): Promise<IssueRow[]> {
  const hasEntryInRange = scope.tx
    .select({ id: painEntries.id })
    .from(painEntries)
    .where(and(eq(painEntries.painIssueId, painIssues.id), entryInRange(scope)));
  const rows = await scope.tx
    .select({
      id: painIssues.id,
      region: painIssues.region,
      side: painIssues.side,
      title: painIssues.title,
      status: painIssues.status,
      resolvedOn: painIssues.resolvedOn,
    })
    .from(painIssues)
    .where(
      and(
        eq(painIssues.familyId, scope.familyId),
        eq(painIssues.healthProfileId, scope.profileId),
        or(eq(painIssues.status, 'tracking'), exists(hasEntryInRange)),
      ),
    );
  return rows.map((row) => ({
    id: row.id,
    ...openPainIssueFields(crypto, scope.familyId, scope.profileId, row.id, row),
    status: row.status,
    resolvedOn: row.resolvedOn,
  }));
}

async function readEntries(scope: Scope, ids: string[], crypto: FamilyEnvelopeCrypto) {
  const rows = await scope.tx
    .select()
    .from(painEntries)
    .where(and(inArray(painEntries.painIssueId, ids), entryInRange(scope)))
    .orderBy(asc(painEntries.recordedAt), asc(painEntries.id));
  const actor = await readPainActors(
    scope.tx,
    rows.flatMap((row) => [row.createdByAccountId]),
  );
  return rows.map((row) => ({
    issueId: row.painIssueId,
    recordedAt: row.recordedAt.toISOString(),
    ...openPainEntryFields(crypto, scope.familyId, scope.profileId, row.id, row),
    createdBy: actor(row.createdByAccountId),
  }));
}

async function readExercises(
  { tx, familyId, profileId, from, to }: Scope,
  ids: string[],
  crypto: FamilyEnvelopeCrypto,
) {
  const rows = await tx
    .select({
      id: exerciseNotes.id,
      issueId: exerciseNotes.painIssueId,
      name: exerciseNotes.name,
      source: exerciseNotes.source,
      prescriber: exerciseNotes.prescriber,
      startDate: exerciseNotes.startDate,
      endDate: exerciseNotes.endDate,
      note: exerciseNotes.note,
    })
    .from(exerciseNotes)
    .where(
      and(
        eq(exerciseNotes.familyId, familyId),
        inArray(exerciseNotes.painIssueId, ids),
        lte(exerciseNotes.startDate, to),
        gte(sql`COALESCE(${exerciseNotes.endDate}, ${to}::date)`, from),
      ),
    )
    .orderBy(asc(exerciseNotes.startDate), asc(exerciseNotes.id));
  return rows.map(({ id, ...row }) => ({
    ...row,
    ...openExerciseNoteFields(crypto, familyId, profileId, id, row),
  }));
}

function compareIssues(a: IssueRow, b: IssueRow): number {
  return (
    Number(a.status !== 'tracking') - Number(b.status !== 'tracking') ||
    regionOrder.indexOf(a.region) - regionOrder.indexOf(b.region) ||
    sideOrder.indexOf(a.side) - sideOrder.indexOf(b.side) ||
    a.id.localeCompare(b.id)
  );
}
