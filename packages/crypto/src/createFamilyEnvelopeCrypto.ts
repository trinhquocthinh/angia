import { computeBlindIndex, computeSha256BlindIndex } from './blindIndex.js';
import type { FamilySubkeys } from './deriveFamilySubkeys.js';
import { EncryptionIntegrityError } from './errors.js';
import { openColumn, openJson, sealColumn, sealJson, type ColumnAadContext } from './familyColumnCrypto.js';

export interface FamilyEnvelopeCrypto {
  readonly familyId: string;
  readonly activeVersion: number;
  readonly activeSubkeys: FamilySubkeys;
  sealColumn(ctx: ColumnAadContext, plaintext: string): string;
  openColumn(ctx: ColumnAadContext, token: string): string;
  sealJson(ctx: ColumnAadContext, value: unknown): string;
  openJson<T>(ctx: ColumnAadContext, token: string): T;
  blindIndex(table: string, column: string, value: string): string;
  sha256BlindIndex(table: string, column: string, sha256Hex: string): string;
}

export function createFamilyEnvelopeCrypto(
  familyId: string,
  subkeysList: ReadonlyArray<FamilySubkeys>,
  activeVersion?: number,
): FamilyEnvelopeCrypto {
  if (!familyId.trim() || subkeysList.length === 0) {
    throw new EncryptionIntegrityError('Cần tối thiểu một bộ khóa con hợp lệ cho gia đình.');
  }
  const byVersion = new Map<number, FamilySubkeys>();
  let latestVersion = 0;
  for (const subkeys of subkeysList) {
    if (subkeys.familyId !== familyId) {
      throw new EncryptionIntegrityError('Khóa con gia đình không khớp familyId.');
    }
    byVersion.set(subkeys.dekVersion, subkeys);
    if (subkeys.dekVersion > latestVersion) latestVersion = subkeys.dekVersion;
  }
  const resolvedActiveVersion = activeVersion ?? latestVersion;
  const activeSubkeys = byVersion.get(resolvedActiveVersion);
  if (!activeSubkeys) {
    throw new EncryptionIntegrityError(`Không tìm thấy dek_version=${resolvedActiveVersion} đang hoạt động.`);
  }
  return {
    familyId,
    activeVersion: resolvedActiveVersion,
    activeSubkeys,
    sealColumn: (ctx, plaintext) => sealColumn(activeSubkeys, ctx, plaintext),
    openColumn: (ctx, token) => openColumn(byVersion, ctx, token),
    sealJson: (ctx, value) => sealJson(activeSubkeys, ctx, value),
    openJson: <T>(ctx: ColumnAadContext, token: string) => openJson<T>(byVersion, ctx, token),
    blindIndex: (table, column, value) => computeBlindIndex(activeSubkeys, { table, column, value }),
    sha256BlindIndex: (table, column, sha256Hex) =>
      computeSha256BlindIndex(activeSubkeys, { table, column, sha256Hex }),
  };
}
