import { randomBytes } from 'node:crypto';
import { EncryptionIntegrityError } from './errors.js';
import type { HealthMasterKeyRing } from './loadHealthMasterKeys.js';
import { unwrapKeyBytesWithMasterRing, wrapKeyBytesWithMasterRing } from './masterKeyAesGcmWrap.js';

export interface WrapFamilyDekInput {
  readonly familyId: string;
  readonly dekVersion: number;
  readonly dek: Uint8Array;
}

export interface WrappedFamilyDek {
  readonly kekId: string;
  readonly wrappedDek: Buffer;
}

export interface UnwrapFamilyDekInput {
  readonly familyId: string;
  readonly dekVersion: number;
  readonly kekId: string;
  readonly wrappedDek: Uint8Array;
}

function buildDekWrapAad(familyId: string, dekVersion: number): Buffer {
  if (!familyId.trim() || !Number.isInteger(dekVersion) || dekVersion < 1) {
    throw new EncryptionIntegrityError('Ngữ cảnh AAD của Family DEK không hợp lệ.');
  }
  return Buffer.from(JSON.stringify(['angia:dek:v1', familyId, dekVersion]), 'utf8');
}

export function generateFamilyDek(): Buffer {
  return randomBytes(32);
}

export function wrapFamilyDek(ring: HealthMasterKeyRing, input: WrapFamilyDekInput): WrappedFamilyDek {
  const { kekId, wrappedKey } = wrapKeyBytesWithMasterRing(
    ring,
    input.dek,
    buildDekWrapAad(input.familyId, input.dekVersion),
    'Family DEK phải đúng 32 byte.',
  );
  return { kekId, wrappedDek: wrappedKey };
}

export function unwrapFamilyDek(ring: HealthMasterKeyRing, input: UnwrapFamilyDekInput): Buffer {
  return unwrapKeyBytesWithMasterRing(
    ring,
    input.kekId,
    input.wrappedDek,
    buildDekWrapAad(input.familyId, input.dekVersion),
    'Giải mã Family DEK thất bại do sai khóa hoặc AAD.',
  );
}
