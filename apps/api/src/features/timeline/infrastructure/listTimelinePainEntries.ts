import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { openNullableText, openNumeric, openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { sql } from 'drizzle-orm';
import type { TimelineSourceQuery } from '../application/ports.js';
import { queryTimelineSource, type TimelineScope } from './queryTimelineSource.js';

type PainEntryData = { issueId: string; region: string; side: string; level: string; note: string | null };

function openPainEntryRow(scope: TimelineScope, crypto: FamilyEnvelopeCrypto, row: Record<string, unknown>) {
  const data = row.data as PainEntryData;
  const entryId = String(row.id);
  return {
    ...row,
    data: {
      ...data,
      region: openText(
        crypto,
        scope.familyId,
        scope.profileId,
        'pain_issues',
        data.issueId,
        'region',
        data.region,
      ),
      side: openText(crypto, scope.familyId, scope.profileId, 'pain_issues', data.issueId, 'side', data.side),
      level: openNumeric(
        crypto,
        scope.familyId,
        scope.profileId,
        'pain_entries',
        entryId,
        'level',
        data.level,
      ),
      note: openNullableText(
        crypto,
        scope.familyId,
        scope.profileId,
        'pain_entries',
        entryId,
        'note',
        data.note,
      ),
    },
  };
}

// BR-064: sổ đau nhức là dữ liệu tự ghi nhận, không qua duyệt và không ẩn theo BR-049.
export function listTimelinePainEntries(
  scope: TimelineScope,
  query: TimelineSourceQuery,
  crypto: FamilyEnvelopeCrypto,
) {
  return queryTimelineSource(
    scope,
    query,
    'pain_entry',
    sql`
    SELECT e.id::text, (e.recorded_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS date,
      to_char(e.recorded_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI') AS time,
      jsonb_build_object('issueId', i.id, 'region', i.region, 'side', i.side,
        'level', e.level, 'note', e.note) AS data
    FROM pain_entries e
    JOIN pain_issues i ON i.id=e.pain_issue_id
      AND i.family_id=${scope.familyId} AND i.health_profile_id=${scope.profileId}
    WHERE e.family_id=${scope.familyId} AND e.health_profile_id=${scope.profileId}
  `,
    (row) => openPainEntryRow(scope, crypto, row),
  );
}
