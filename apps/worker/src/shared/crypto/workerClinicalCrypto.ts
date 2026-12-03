import { canonicalizeNumericString, type FamilyEnvelopeCrypto } from '@angia/crypto';

export function openWorkerText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string,
): string {
  return crypto.openColumn(
    {
      familyId: familyId.toLowerCase(),
      ownerId: ownerId.toLowerCase(),
      table,
      rowId: rowId.toLowerCase(),
      column,
    },
    value,
  );
}

export function openWorkerNullableText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string | null,
): string | null {
  return value === null ? null : openWorkerText(crypto, familyId, ownerId, table, rowId, column, value);
}

export function openWorkerNullableNumericText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string | null,
): string | null {
  if (value === null) return null;
  return canonicalizeNumericString(openWorkerText(crypto, familyId, ownerId, table, rowId, column, value));
}
