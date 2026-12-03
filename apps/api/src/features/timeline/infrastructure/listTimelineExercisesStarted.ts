import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { sql } from 'drizzle-orm';
import type { TimelineSourceQuery } from '../application/ports.js';
import { queryTimelineSource, type TimelineScope } from './queryTimelineSource.js';

type ExerciseRowData = {
  issueId: string;
  region: string;
  side: string;
  exerciseId: string;
  name: string;
  source: string;
};

function openExerciseRow(scope: TimelineScope, crypto: FamilyEnvelopeCrypto, row: Record<string, unknown>) {
  const data = row.data as ExerciseRowData;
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
      name: openText(
        crypto,
        scope.familyId,
        scope.profileId,
        'exercise_notes',
        data.exerciseId,
        'name',
        data.name,
      ),
    },
  };
}

export function listTimelineExercisesStarted(
  scope: TimelineScope,
  query: TimelineSourceQuery,
  crypto: FamilyEnvelopeCrypto,
) {
  return queryTimelineSource(
    scope,
    query,
    'exercise_started',
    sql`
    SELECT x.id::text, x.start_date AS date, NULL::text AS time,
      jsonb_build_object('issueId', i.id, 'region', i.region, 'side', i.side,
        'exerciseId', x.id, 'name', x.name, 'source', x.source) AS data
    FROM exercise_notes x
    JOIN pain_issues i ON i.id=x.pain_issue_id
      AND i.family_id=${scope.familyId} AND i.health_profile_id=${scope.profileId}
    WHERE x.family_id=${scope.familyId} AND x.health_profile_id=${scope.profileId}
  `,
    (row) => openExerciseRow(scope, crypto, row),
  );
}
