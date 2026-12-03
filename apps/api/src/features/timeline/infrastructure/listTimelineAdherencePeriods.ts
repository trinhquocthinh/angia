import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { sql } from 'drizzle-orm';
import { openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import type { TimelineSourceQuery } from '../application/ports.js';
import { queryTimelineSource, type TimelineScope } from './queryTimelineSource.js';

export function listTimelineAdherencePeriods(
  scope: TimelineScope,
  query: TimelineSourceQuery,
  crypto: FamilyEnvelopeCrypto,
) {
  return queryTimelineSource(
    scope,
    query,
    'adherence_period',
    sql`
    SELECT a.id::text, a.from_date AS date, NULL::text AS time,
      jsonb_build_object('medicationName',a.medication_name,'status',a.status) AS data
    FROM adherence_periods a WHERE a.family_id=${scope.familyId} AND a.health_profile_id=${scope.profileId}
  `,
    (row) => {
      const data = row.data as Record<string, unknown>;
      return {
        ...row,
        data: {
          ...data,
          medicationName: openText(
            crypto,
            scope.familyId,
            scope.profileId,
            'adherence_periods',
            row.id as string,
            'medication_name',
            data.medicationName as string,
          ),
        },
      };
    },
  );
}
