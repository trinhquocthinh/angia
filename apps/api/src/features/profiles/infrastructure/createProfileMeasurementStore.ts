import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { measurements } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { toMeasurement, toMeasurementRow } from '../../measurements/infrastructure/measurementRows.js';
import type { ProfileStore } from '../application/ports.js';

// Dùng transaction của hồ sơ: lỗi ghi hoặc mã hóa số đo sẽ hủy cả hồ sơ vừa tạo.
export function createProfileMeasurementStore(
  tx: FamilyScopedTx,
  familyId: string,
  cryptoFor: () => Promise<FamilyEnvelopeCrypto>,
): Pick<ProfileStore, 'insertInitialMeasurements' | 'listProfileMeasurements'> {
  return {
    insertInitialMeasurements: async (input) => {
      if (!input.length) return;
      const crypto = await cryptoFor();
      await tx.insert(measurements).values(input.map((row) => toMeasurementRow(row, familyId, crypto)));
    },
    listProfileMeasurements: async (profileIds) => {
      if (!profileIds.length) return [];
      const rows = await tx
        .select()
        .from(measurements)
        .where(and(eq(measurements.familyId, familyId), inArray(measurements.healthProfileId, profileIds)))
        .orderBy(desc(measurements.measuredOn), desc(measurements.createdAt), desc(measurements.id));
      const crypto = await cryptoFor();
      // Sort ổn định giữ thứ tự created_at (đủ microsecond) và id từ PostgreSQL khi ngày/giờ trùng.
      return rows
        .map((row) => toMeasurement(crypto, familyId, row))
        .sort(
          (a, b) =>
            b.measuredOn.localeCompare(a.measuredOn) ||
            Number(b.measuredTime !== null) - Number(a.measuredTime !== null) ||
            (b.measuredTime ?? '').localeCompare(a.measuredTime ?? ''),
        );
    },
  };
}
