import { sql } from 'drizzle-orm';
import {
  painIssues as issues,
  painEntries as entries,
  exerciseNotes as exercises,
} from '@src/shared/db/schema/index.js';

const ofIssue = sql`${entries.familyId} = ${issues.familyId} AND ${entries.healthProfileId} = ${issues.healthProfileId} AND ${entries.painIssueId} = ${issues.id}`;
const ofExercises = sql`${exercises.familyId} = ${issues.familyId} AND ${exercises.healthProfileId} = ${issues.healthProfileId} AND ${exercises.painIssueId} = ${issues.id}`;

export const painSummaryColumns = {
  id: issues.id,
  region: issues.region,
  side: issues.side,
  title: issues.title,
  status: issues.status,
  resolvedOn: issues.resolvedOn,
  createdBy: issues.createdByAccountId,
  updatedBy: issues.updatedByAccountId,
  updatedAt: issues.updatedAt,
  lastEntryId: sql<string>`(SELECT ${entries.id}::text FROM ${entries} WHERE ${ofIssue} ORDER BY ${entries.recordedAt} DESC, ${entries.id} DESC LIMIT 1)`,
  lastEntryLevel: sql<string>`(SELECT ${entries.level} FROM ${entries} WHERE ${ofIssue} ORDER BY ${entries.recordedAt} DESC, ${entries.id} DESC LIMIT 1)`,
  recordedAt:
    sql`(SELECT ${entries.recordedAt} FROM ${entries} WHERE ${ofIssue} ORDER BY ${entries.recordedAt} DESC, ${entries.id} DESC LIMIT 1)`.mapWith(
      entries.recordedAt,
    ),
  entryCount: sql`(SELECT count(*) FROM ${entries} WHERE ${ofIssue})`.mapWith(Number),
  exerciseCount: sql`(SELECT count(*) FROM ${exercises} WHERE ${ofExercises})`.mapWith(Number),
};
