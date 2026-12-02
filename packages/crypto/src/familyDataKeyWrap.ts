import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { EncryptionIntegrityError, EncryptionKeyUnavailableError } from './errors.js';
import type { HealthMasterKeyRing } from './loadHealthMasterKeys.js';

const IV_BYTES = 12;
const DEK_BYTES = 32;
const TAG_BYTES = 16;
const WRAPPED_DEK_BYTES = IV_BYTES + DEK_BYTES + TAG_BYTES;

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
  return randomBytes(DEK_BYTES);
}

export function wrapFamilyDek(ring: HealthMasterKeyRing, input: WrapFamilyDekInput): WrappedFamilyDek {
  if (input.dek.byteLength !== DEK_BYTES) {
    throw new EncryptionIntegrityError('Family DEK phải đúng 32 byte.');
  }
  const aad = buildDekWrapAad(input.familyId, input.dekVersion);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', ring.active.wrapKey, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(input.dek), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    kekId: ring.active.kekId,
    wrappedDek: Buffer.concat([iv, ciphertext, tag]),
  };
}

export function unwrapFamilyDek(ring: HealthMasterKeyRing, input: UnwrapFamilyDekInput): Buffer {
  const masterKey = ring.keys.get(input.kekId);
  if (!masterKey) {
    throw new EncryptionKeyUnavailableError(`Không tìm thấy khóa chủ KEK "${input.kekId}".`);
  }
  if (input.wrappedDek.byteLength !== WRAPPED_DEK_BYTES) {
    throw new EncryptionIntegrityError('Độ dài wrapped_dek không khớp chuẩn 60 byte.');
  }
  const buf = Buffer.from(input.wrappedDek);
  const iv = buf.subarray(0, IV_BYTES);
  const ciphertext = buf.subarray(IV_BYTES, IV_BYTES + DEK_BYTES);
  const tag = buf.subarray(IV_BYTES + DEK_BYTES);
  const aad = buildDekWrapAad(input.familyId, input.dekVersion);
  try {
    const decipher = createDecipheriv('aes-256-gcm', masterKey.wrapKey, iv, {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new EncryptionIntegrityError('Giải mã Family DEK thất bại do sai khóa hoặc AAD.');
  }
}
