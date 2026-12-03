import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { EncryptionIntegrityError, EncryptionKeyUnavailableError } from './errors.js';
import type { HealthMasterKeyRing } from './loadHealthMasterKeys.js';

const PREFIX = 'qmail1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEK_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const B64URL_RE = /^[A-Za-z0-9_-]{38,20000}$/;

function buildQueueMailAad(to: string, subject: string, kekId: string): Buffer {
  return Buffer.from(JSON.stringify(['angia:queue-mail:v1', to, subject, kekId]), 'utf8');
}

function parseSealedQueueMailText(sealedText: string): {
  readonly kekId: string;
  readonly iv: Buffer;
  readonly ciphertext: Buffer;
  readonly tag: Buffer;
} {
  const parts = sealedText.split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX) {
    throw new EncryptionIntegrityError('Định dạng nội dung hàng đợi email không hợp lệ.');
  }
  const [, kekId = '', payloadB64 = ''] = parts;
  if (!KEK_ID_RE.test(kekId) || !B64URL_RE.test(payloadB64)) {
    throw new EncryptionIntegrityError('Phần khóa hoặc dữ liệu hàng đợi email không hợp lệ.');
  }
  const raw = Buffer.from(payloadB64, 'base64url');
  if (raw.byteLength < IV_BYTES + 1 + TAG_BYTES || raw.toString('base64url') !== payloadB64) {
    throw new EncryptionIntegrityError('Dữ liệu mã hóa hàng đợi email sai chuẩn.');
  }
  return {
    kekId,
    iv: raw.subarray(0, IV_BYTES),
    ciphertext: raw.subarray(IV_BYTES, raw.byteLength - TAG_BYTES),
    tag: raw.subarray(raw.byteLength - TAG_BYTES),
  };
}

// Bọc nội dung email chứa token nhạy cảm bằng KEK_queue trước khi enqueue vào pg-boss (SPEC-088).
export function sealQueueMailText(
  ring: HealthMasterKeyRing,
  message: { readonly to: string; readonly subject: string; readonly text: string },
): string {
  const plain = Buffer.from(message.text, 'utf8');
  if (plain.byteLength === 0) {
    throw new EncryptionIntegrityError('Nội dung email cần mã hóa không được rỗng.');
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', ring.active.queueKey, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(buildQueueMailAad(message.to, message.subject, ring.active.kekId));
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const packed = Buffer.concat([iv, encrypted, cipher.getAuthTag()]).toString('base64url');
  return `${PREFIX}.${ring.active.kekId}.${packed}`;
}

// Giải mã nội dung email tại Worker ngay trước khi gửi SMTP; không lộ PII trong thông điệp lỗi.
export function openQueueMailText(
  ring: HealthMasterKeyRing,
  message: { readonly to: string; readonly subject: string; readonly sealedText: string },
): string {
  const parsed = parseSealedQueueMailText(message.sealedText);
  const key = ring.keys.get(parsed.kekId);
  if (!key) {
    throw new EncryptionKeyUnavailableError(`Không tìm thấy khóa chủ KEK "${parsed.kekId}".`);
  }
  try {
    const decipher = createDecipheriv('aes-256-gcm', key.queueKey, parsed.iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(buildQueueMailAad(message.to, message.subject, parsed.kekId));
    decipher.setAuthTag(parsed.tag);
    const plain = Buffer.concat([decipher.update(parsed.ciphertext), decipher.final()]).toString('utf8');
    if (!plain) {
      throw new EncryptionIntegrityError('Nội dung email sau giải mã không hợp lệ.');
    }
    return plain;
  } catch (error) {
    if (error instanceof EncryptionIntegrityError) throw error;
    throw new EncryptionIntegrityError('Xác thực AAD/GCM của email hàng đợi thất bại.');
  }
}
