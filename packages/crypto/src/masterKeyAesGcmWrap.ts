import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { EncryptionIntegrityError, EncryptionKeyUnavailableError } from './errors.js';
import type { HealthMasterKeyRing } from './loadHealthMasterKeys.js';

const IV_BYTES = 12;
const KEY_BYTES = 32;
const TAG_BYTES = 16;
export const WRAPPED_KEY_BYTES = IV_BYTES + KEY_BYTES + TAG_BYTES;

export function wrapKeyBytesWithMasterRing(
  ring: HealthMasterKeyRing,
  rawKey: Uint8Array,
  aad: Buffer,
  sizeErrorMessage: string,
): { readonly kekId: string; readonly wrappedKey: Buffer } {
  if (rawKey.byteLength !== KEY_BYTES) {
    throw new EncryptionIntegrityError(sizeErrorMessage);
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', ring.active.wrapKey, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(rawKey), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    kekId: ring.active.kekId,
    wrappedKey: Buffer.concat([iv, ciphertext, tag]),
  };
}

export function unwrapKeyBytesWithMasterRing(
  ring: HealthMasterKeyRing,
  kekId: string,
  wrappedKey: Uint8Array,
  aad: Buffer,
  failureMessage: string,
): Buffer {
  const masterKey = ring.keys.get(kekId);
  if (!masterKey) {
    throw new EncryptionKeyUnavailableError(`Không tìm thấy khóa chủ KEK "${kekId}".`);
  }
  if (wrappedKey.byteLength !== WRAPPED_KEY_BYTES) {
    throw new EncryptionIntegrityError('Độ dài wrapped_key không khớp chuẩn 60 byte.');
  }
  const buf = Buffer.from(wrappedKey);
  const iv = buf.subarray(0, IV_BYTES);
  const ciphertext = buf.subarray(IV_BYTES, IV_BYTES + KEY_BYTES);
  const tag = buf.subarray(IV_BYTES + KEY_BYTES);
  try {
    const decipher = createDecipheriv('aes-256-gcm', masterKey.wrapKey, iv, {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new EncryptionIntegrityError(failureMessage);
  }
}
