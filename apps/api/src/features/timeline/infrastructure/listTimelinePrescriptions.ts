import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { sql } from 'drizzle-orm';
import { openNullableText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import type { TimelineSourceQuery } from '../application/ports.js';
import { queryTimelineSource, type TimelineScope } from './queryTimelineSource.js';
import { approvedTimelineRecord } from './approvedTimelineRecord.js';

export function listTimelinePrescriptions(
  scope: TimelineScope,
  query: TimelineSourceQuery,
  crypto: FamilyEnvelopeCrypto,
) {
  return queryTimelineSource(
    scope,
    query,
    'prescription',
    sql`
    SELECT p.id::text, p.issued_date AS date, NULL::text AS time,
      jsonb_build_object('prescriptionId',p.id,'facility',p.facility,'diagnosis',p.diagnosis,
        'itemCount',(SELECT count(*) FROM prescription_items i WHERE i.prescription_id=p.id
          AND i.family_id=${scope.familyId}), 'diffSummary',NULL) AS data
    FROM prescriptions p WHERE p.family_id=${scope.familyId} AND p.health_profile_id=${scope.profileId}
      AND (${approvedTimelineRecord(scope, 'p')})
  `,
    (row) => {
      const data = row.data as Record<string, unknown>;
      const rowId = row.id as string;
      return {
        ...row,
        data: {
          ...data,
          facility: openNullableText(
            crypto,
            scope.familyId,
            scope.profileId,
            'prescriptions',
            rowId,
            'facility',
            data.facility as string | null,
          ),
          diagnosis: openNullableText(
            crypto,
            scope.familyId,
            scope.profileId,
            'prescriptions',
            rowId,
            'diagnosis',
            data.diagnosis as string | null,
          ),
        },
      };
    },
  );
}
