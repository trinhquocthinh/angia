import type { FamilyEnvelopeCrypto, HealthMasterKeyRing } from '@angia/crypto';
import { openNumeric, sealNumeric } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { and, asc, eq, gte, lt } from 'drizzle-orm';
import { findProfileInFamily } from '@src/features/profiles/infrastructure/findProfileInFamily.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { temperatureReadings } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import { type FamilyScope, type FamilyScopedTx, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { TemperatureRepository } from '../application/ports.js';

type TemperatureStore = Parameters<Parameters<TemperatureRepository['withFamily']>[1]>[0];
type NewTemperatureReading = Parameters<TemperatureStore['insertReading']>[0];

const columns = {
  id: temperatureReadings.id,
  celsius: temperatureReadings.celsius,
  measuredAt: temperatureReadings.measuredAt,
  recordedBy: temperatureReadings.recordedByAccountId,
  recordedAt: temperatureReadings.createdAt,
};

async function insertReadingRow(
  tx: FamilyScopedTx,
  familyId: string,
  input: NewTemperatureReading,
  crypto: FamilyEnvelopeCrypto,
) {
  const id = newId();
  const ownerId = input.healthProfileId;
  const sealed = sealNumeric(crypto, familyId, ownerId, 'temperature_readings', id, 'celsius', input.celsius);
  const [row] = await tx
    .insert(temperatureReadings)
    .values({
      id,
      familyId,
      healthProfileId: ownerId,
      celsius: sealed,
      measuredAt: input.measuredAt,
      recordedByAccountId: input.recordedBy,
    })
    .returning(columns);
  if (!row) throw new Error('Không ghi được nhiệt độ');
  return {
    ...row,
    celsius: openNumeric(crypto, familyId, ownerId, 'temperature_readings', row.id, 'celsius', row.celsius),
  };
}

async function listReadingRows(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  range: { from: Date; to: Date },
  getCrypto: () => Promise<FamilyEnvelopeCrypto>,
) {
  const rows = await tx
    .select(columns)
    .from(temperatureReadings)
    .where(
      and(
        eq(temperatureReadings.familyId, familyId),
        eq(temperatureReadings.healthProfileId, profileId),
        gte(temperatureReadings.measuredAt, range.from),
        lt(temperatureReadings.measuredAt, range.to),
      ),
    )
    .orderBy(asc(temperatureReadings.measuredAt), asc(temperatureReadings.id));
  if (rows.length === 0) return [];
  const crypto = await getCrypto();
  return rows.map((row) => ({
    ...row,
    celsius: openNumeric(crypto, familyId, profileId, 'temperature_readings', row.id, 'celsius', row.celsius),
  }));
}

function buildTemperatureStore(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
  profileReadLock: 'share' | null,
): TemperatureStore {
  const getCrypto = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return {
    findProfile: (id) => findProfileInFamily(tx, familyId, id, profileReadLock ?? undefined),
    insertReading: async (input) => insertReadingRow(tx, familyId, input, await getCrypto()),
    deleteReading: async (profileId, readingId) =>
      (
        await tx
          .delete(temperatureReadings)
          .where(
            and(
              eq(temperatureReadings.id, readingId),
              eq(temperatureReadings.familyId, familyId),
              eq(temperatureReadings.healthProfileId, profileId),
            ),
          )
          .returning({ id: temperatureReadings.id })
      ).length > 0,
    listReadings: (profileId, range) => listReadingRows(tx, familyId, profileId, range, getCrypto),
  };
}

// RLS qua withFamilyScope; điều kiện family_id/hồ sơ bổ sung phòng thủ theo chiều sâu.
export function createTemperatureRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  scope: FamilyScope = withFamilyScope,
  profileReadLock: 'share' | null = 'share',
): TemperatureRepository {
  return {
    withFamily: (familyId, work) =>
      scope(db, familyId, (tx) => work(buildTemperatureStore(tx, familyId, masterKeys, profileReadLock))),
  };
}
