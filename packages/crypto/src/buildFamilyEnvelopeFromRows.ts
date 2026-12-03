import { createFamilyEnvelopeCrypto, type FamilyEnvelopeCrypto } from './createFamilyEnvelopeCrypto.js';
import { deriveFamilySubkeys, type FamilySubkeys } from './deriveFamilySubkeys.js';
import { EncryptionKeyUnavailableError } from './errors.js';
import { unwrapFamilyDek } from './familyDataKeyWrap.js';
import type { HealthMasterKeyRing } from './loadHealthMasterKeys.js';

export interface StoredFamilyDataKeyRow {
  readonly familyId: string;
  readonly dekVersion: number;
  readonly state: string;
  readonly wrappingMode: string;
  readonly kekId: string;
  readonly wrappedDek: Uint8Array;
}

export function buildFamilyEnvelopeFromRows(
  ring: HealthMasterKeyRing,
  familyId: string,
  rows: ReadonlyArray<StoredFamilyDataKeyRow>,
): FamilyEnvelopeCrypto {
  const usable = rows.filter(
    (row) =>
      row.familyId === familyId &&
      row.wrappingMode === 'server_kek_v1' &&
      (row.state === 'active' || row.state === 'decrypt_only'),
  );
  const active = usable.find((row) => row.state === 'active');
  if (!active) {
    throw new EncryptionKeyUnavailableError(`Thiếu khóa DEK đang hoạt động cho gia đình ${familyId}.`);
  }
  const subkeysList: FamilySubkeys[] = [];
  for (const row of usable) {
    const dek = unwrapFamilyDek(ring, {
      familyId,
      dekVersion: row.dekVersion,
      kekId: row.kekId,
      wrappedDek: row.wrappedDek,
    });
    try {
      subkeysList.push(deriveFamilySubkeys(dek, familyId, row.dekVersion));
    } finally {
      dek.fill(0);
    }
  }
  return createFamilyEnvelopeCrypto(familyId, subkeysList, active.dekVersion);
}
