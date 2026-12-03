import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type pg from 'pg';
import { ENC1_TOKEN_RE } from './healthTableCryptoSpecs.js';

interface AdherencePeriodRow {
  readonly id: string;
  readonly profile_id: string;
  readonly medication_name: string;
  readonly from_date: string;
  readonly to_date: string | null;
}

function rangesOverlap(aFrom: string, aTo: string | null, bFrom: string, bTo: string | null): boolean {
  const endA = aTo ?? '9999-12-31';
  const endB = bTo ?? '9999-12-31';
  return aFrom <= endB && bFrom <= endA;
}

function resolvePlainMedicationName(
  envelope: FamilyEnvelopeCrypto,
  familyId: string,
  row: AdherencePeriodRow,
): string {
  if (!ENC1_TOKEN_RE.test(row.medication_name)) return row.medication_name;
  return envelope.openColumn(
    {
      familyId: familyId.toLowerCase(),
      ownerId: row.profile_id.toLowerCase(),
      table: 'adherence_periods',
      rowId: row.id.toLowerCase(),
      column: 'medication_name',
    },
    row.medication_name,
  );
}

// Kiểm tra trước cutover xem chuẩn normalizeV1 có gộp 2 giai đoạn dùng thuốc trùng ngày trên cùng hồ sơ hay không.
export async function assertNoAdherenceUpgradeCollisions(
  client: pg.Client,
  envelopes: ReadonlyMap<string, FamilyEnvelopeCrypto>,
): Promise<void> {
  for (const [familyId, envelope] of envelopes) {
    const { rows } = await client.query<AdherencePeriodRow>(
      `SELECT id::text AS id, health_profile_id::text AS profile_id, medication_name::text AS medication_name,
              from_date::text AS from_date, to_date::text AS to_date
       FROM public.adherence_periods WHERE family_id = $1 ORDER BY health_profile_id, from_date, id`,
      [familyId],
    );
    const seenByGroup = new Map<string, AdherencePeriodRow[]>();
    for (const row of rows) {
      const plain = resolvePlainMedicationName(envelope, familyId, row);
      const nextHmac = envelope.blindIndex('adherence_periods', 'medication_name_normalized', plain);
      const groupKey = `${row.profile_id}:${nextHmac}`;
      const existing = seenByGroup.get(groupKey) ?? [];
      for (const prev of existing) {
        if (rangesOverlap(prev.from_date, prev.to_date, row.from_date, row.to_date)) {
          throw new Error(
            `Phát hiện va chạm chuẩn hóa adherence_periods (normalizeV1) cần xử lý trước cutover: family=${familyId} profile=${row.profile_id} rows=${prev.id},${row.id}`,
          );
        }
      }
      existing.push(row);
      seenByGroup.set(groupKey, existing);
    }
  }
}
