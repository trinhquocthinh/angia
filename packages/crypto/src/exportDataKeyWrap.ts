import { createSecretKey, randomBytes, type KeyObject } from 'node:crypto';
import { EncryptionIntegrityError } from './errors.js';
import type { HealthMasterKeyRing } from './loadHealthMasterKeys.js';
import {
  WRAPPED_KEY_BYTES,
  unwrapKeyBytesWithMasterRing,
  wrapKeyBytesWithMasterRing,
} from './masterKeyAesGcmWrap.js';

export const WRAPPED_EXPORT_DEK_BYTES = WRAPPED_KEY_BYTES;
export const ANGIAE01_EXPORT_DEK_VERSION = 0;

export interface WrapExportDekInput {
  readonly exportId: string;
  readonly dek: Uint8Array;
}

export interface WrappedExportDek {
  readonly kekId: string;
  readonly wrappedKey: Buffer;
}

export interface UnwrapExportDekInput {
  readonly exportId: string;
  readonly kekId: string;
  readonly wrappedKey: Uint8Array;
}

function buildExportDekAad(exportId: string): Buffer {
  if (!exportId.trim()) {
    throw new EncryptionIntegrityError('Ngữ cảnh AAD của export_dek không hợp lệ.');
  }
  return Buffer.from(JSON.stringify(['angia:export-dek:v1', exportId]), 'utf8');
}

export function generateExportDek(): Buffer {
  return randomBytes(32);
}

export function wrapExportDek(ring: HealthMasterKeyRing, input: WrapExportDekInput): WrappedExportDek {
  return wrapKeyBytesWithMasterRing(
    ring,
    input.dek,
    buildExportDekAad(input.exportId),
    'export_dek phải đúng 32 byte.',
  );
}

export function unwrapExportDek(ring: HealthMasterKeyRing, input: UnwrapExportDekInput): KeyObject {
  const raw = unwrapKeyBytesWithMasterRing(
    ring,
    input.kekId,
    input.wrappedKey,
    buildExportDekAad(input.exportId),
    'Giải mã export_dek thất bại do sai khóa hoặc AAD.',
  );
  try {
    return createSecretKey(raw);
  } finally {
    raw.fill(0);
  }
}
