import { createHmac } from 'node:crypto';
import type { FamilySubkeys } from './deriveFamilySubkeys.js';
import { EncryptionIntegrityError } from './errors.js';
import { normalizeV1 } from './normalizeV1.js';

const SHA256_HEX_RE = /^[0-9a-fA-F]{64}$/;

export interface BlindIndexInput {
  readonly table: string;
  readonly column: string;
  readonly value: string;
}

export interface Sha256BlindIndexInput {
  readonly table: string;
  readonly column: string;
  readonly sha256Hex: string;
}

function hmacNormalized(subkeys: FamilySubkeys, table: string, column: string, normalized: string): string {
  if (!table.trim() || !column.trim()) {
    throw new EncryptionIntegrityError('Thiếu tên bảng hoặc cột khi tạo Blind Index.');
  }
  const payload = JSON.stringify(['angia:idx:v1', table, column, normalized]);
  const digest = createHmac('sha256', subkeys.idxKey).update(payload, 'utf8').digest('hex');
  return `hmac1.${digest}`;
}

export function computeBlindIndex(subkeys: FamilySubkeys, input: BlindIndexInput): string {
  return hmacNormalized(subkeys, input.table, input.column, normalizeV1(input.value));
}

export function computeSha256BlindIndex(subkeys: FamilySubkeys, input: Sha256BlindIndexInput): string {
  if (!SHA256_HEX_RE.test(input.sha256Hex)) {
    throw new EncryptionIntegrityError('SHA-256 hex không hợp lệ để tạo Blind Index.');
  }
  return hmacNormalized(subkeys, input.table, input.column, input.sha256Hex.toLowerCase());
}
