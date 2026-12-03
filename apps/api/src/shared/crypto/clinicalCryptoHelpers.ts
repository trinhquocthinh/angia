import { canonicalizeNumericString, type FamilyEnvelopeCrypto } from '@angia/crypto';

export function sealText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string,
): string {
  return crypto.sealColumn(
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

export function sealNullableText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string | null,
): string | null {
  return value === null ? null : sealText(crypto, familyId, ownerId, table, rowId, column, value);
}

export function openText(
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

export function openNullableText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string | null,
): string | null {
  return value === null ? null : openText(crypto, familyId, ownerId, table, rowId, column, value);
}

export function sealNumeric(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: number,
): string {
  return sealText(crypto, familyId, ownerId, table, rowId, column, canonicalizeNumericString(String(value)));
}

export function sealNullableNumeric(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: number | null,
): string | null {
  return value === null ? null : sealNumeric(crypto, familyId, ownerId, table, rowId, column, value);
}

export function openNumeric(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string,
): number {
  return Number(openText(crypto, familyId, ownerId, table, rowId, column, value));
}

export function openNullableNumeric(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string | null,
): number | null {
  return value === null ? null : openNumeric(crypto, familyId, ownerId, table, rowId, column, value);
}
