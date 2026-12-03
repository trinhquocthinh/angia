import { timingSafeEqual } from 'node:crypto';
import { computeBlindIndex, computeSha256BlindIndex } from './blindIndex.js';
import type { FamilySubkeys } from './deriveFamilySubkeys.js';
import { EncryptionIntegrityError } from './errors.js';
import { openColumn, openJson, sealColumn, sealJson, type ColumnAadContext } from './familyColumnCrypto.js';

const HMAC_TOKEN_RE = /^hmac1\.[0-9a-f]{64}$/;
const SHA256_HEX_RE = /^[0-9a-fA-F]{64}$/;

export interface FamilyEnvelopeCrypto {
  readonly familyId: string;
  readonly activeVersion: number;
  readonly activeSubkeys: FamilySubkeys;
  getSubkeys(dekVersion: number): FamilySubkeys | undefined;
  sealColumn(ctx: ColumnAadContext, plaintext: string): string;
  openColumn(ctx: ColumnAadContext, token: string): string;
  sealJson(ctx: ColumnAadContext, value: unknown): string;
  openJson<T>(ctx: ColumnAadContext, token: string): T;
  blindIndex(table: string, column: string, value: string): string;
  blindIndexAllVersions(table: string, column: string, value: string): string[];
  sha256BlindIndex(table: string, column: string, sha256Hex: string): string;
  verifySha256BlindIndex(table: string, column: string, sha256Hex: string, storedToken: string): boolean;
}

function matchesSha256Token(
  subkeysList: Iterable<FamilySubkeys>,
  table: string,
  column: string,
  sha256Hex: string,
  storedToken: string,
): boolean {
  if (!HMAC_TOKEN_RE.test(storedToken) || !SHA256_HEX_RE.test(sha256Hex)) return false;
  const target = Buffer.from(storedToken, 'utf8');
  for (const subkeys of subkeysList) {
    const candidate = Buffer.from(computeSha256BlindIndex(subkeys, { table, column, sha256Hex }), 'utf8');
    if (candidate.byteLength === target.byteLength && timingSafeEqual(candidate, target)) return true;
  }
  return false;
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
    getSubkeys: (dekVersion) => byVersion.get(dekVersion),
    sealColumn: (ctx, plaintext) => sealColumn(activeSubkeys, ctx, plaintext),
    openColumn: (ctx, token) => openColumn(byVersion, ctx, token),
    sealJson: (ctx, value) => sealJson(activeSubkeys, ctx, value),
    openJson: <T>(ctx: ColumnAadContext, token: string) => openJson<T>(byVersion, ctx, token),
    blindIndex: (table, column, value) => computeBlindIndex(activeSubkeys, { table, column, value }),
    blindIndexAllVersions: (table, column, value) =>
      [...byVersion.values()].map((sk) => computeBlindIndex(sk, { table, column, value })),
    sha256BlindIndex: (table, column, sha256Hex) =>
      computeSha256BlindIndex(activeSubkeys, { table, column, sha256Hex }),
    verifySha256BlindIndex: (table, column, sha256Hex, storedToken) =>
      matchesSha256Token(byVersion.values(), table, column, sha256Hex, storedToken),
  };
}
