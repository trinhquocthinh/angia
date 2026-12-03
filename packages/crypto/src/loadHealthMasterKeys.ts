import { createSecretKey, hkdfSync, timingSafeEqual, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { EncryptionConfigError } from './errors.js';

const KEK_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const BASE64_32B_RE = /^[A-Za-z0-9+/]{43}=$/;
const BASE64URL_32B_RE = /^[A-Za-z0-9_-]{43}$/;
const KEK_SALT = 'angia:kek:salt:v1';

export interface DerivedMasterKey {
  readonly kekId: string;
  readonly wrapKey: KeyObject;
  readonly queueKey: KeyObject;
}

export interface HealthMasterKeyRing {
  readonly active: DerivedMasterKey;
  readonly keys: ReadonlyMap<string, DerivedMasterKey>;
}

export interface ForbiddenSecretEntry {
  readonly name: string;
  readonly value: string | undefined;
}

export interface LoadHealthMasterKeysOptions {
  readonly masterKeysFile?: string | undefined;
  readonly masterKeysEnv?: string | undefined;
  readonly forbiddenSecrets?: ReadonlyArray<ForbiddenSecretEntry>;
}

function decodeBase64Key32(encoded: string): Buffer | null {
  if (BASE64_32B_RE.test(encoded)) {
    const buf = Buffer.from(encoded, 'base64');
    return buf.length === 32 && buf.toString('base64') === encoded ? buf : null;
  }
  if (BASE64URL_32B_RE.test(encoded)) {
    const buf = Buffer.from(encoded, 'base64url');
    return buf.length === 32 && buf.toString('base64url') === encoded ? buf : null;
  }
  return null;
}

function assertNoSecretCollision(
  kekId: string,
  rawEncoded: string,
  rawBytes: Buffer,
  forbiddenSecrets: ReadonlyArray<ForbiddenSecretEntry>,
): void {
  for (const entry of forbiddenSecrets) {
    if (!entry.value) continue;
    const trimmed = entry.value.trim();
    if (!trimmed) continue;
    const utf8 = Buffer.from(entry.value, 'utf8');
    const decoded = decodeBase64Key32(trimmed);
    const sameBytes =
      trimmed === rawEncoded ||
      (utf8.length === 32 && timingSafeEqual(utf8, rawBytes)) ||
      (decoded !== null && timingSafeEqual(decoded, rawBytes));
    if (sameBytes) {
      throw new EncryptionConfigError(
        `KEK "${kekId}" không được trùng giá trị hoặc byte khóa với ${entry.name}.`,
      );
    }
  }
}

function resolveRawMasterKeysSpec(options: LoadHealthMasterKeysOptions): string {
  const filePath = options.masterKeysFile?.trim();
  if (filePath) {
    try {
      const content = readFileSync(filePath, 'utf8').trim();
      if (!content) {
        throw new EncryptionConfigError('Tệp HEALTH_DATA_MASTER_KEYS_FILE không được rỗng.');
      }
      return content;
    } catch (error) {
      if (error instanceof EncryptionConfigError) throw error;
      throw new EncryptionConfigError('Không đọc được tệp HEALTH_DATA_MASTER_KEYS_FILE.');
    }
  }
  const envValue = options.masterKeysEnv?.trim();
  if (!envValue) {
    throw new EncryptionConfigError(
      'Thiếu HEALTH_DATA_MASTER_KEYS_FILE hoặc HEALTH_DATA_MASTER_KEYS khi khởi động.',
    );
  }
  return envValue;
}

function deriveMasterKeyPair(kekId: string, rawBytes: Buffer): DerivedMasterKey {
  const wrapKey = createSecretKey(
    Buffer.from(hkdfSync('sha256', rawBytes, KEK_SALT, 'angia:kek-wrap:v1', 32)),
  );
  const queueKey = createSecretKey(
    Buffer.from(hkdfSync('sha256', rawBytes, KEK_SALT, 'angia:queue-mail:v1', 32)),
  );
  return { kekId, wrapKey, queueKey };
}

export function loadHealthMasterKeys(options: LoadHealthMasterKeysOptions): HealthMasterKeyRing {
  const rawSpec = resolveRawMasterKeysSpec(options);
  const entries = rawSpec.split(',').map((part) => part.trim());
  const keys = new Map<string, DerivedMasterKey>();
  let active: DerivedMasterKey | undefined;
  const forbidden = options.forbiddenSecrets ?? [];

  for (const entry of entries) {
    const colonIdx = entry.indexOf(':');
    if (!entry || colonIdx <= 0) {
      throw new EncryptionConfigError('Định dạng KEK phải là <kek_id>:<base64_32B>.');
    }
    const kekId = entry.slice(0, colonIdx).trim();
    const rawEncoded = entry.slice(colonIdx + 1).trim();
    if (!KEK_ID_RE.test(kekId)) {
      throw new EncryptionConfigError(`Mã kek_id "${kekId}" không hợp lệ.`);
    }
    if (keys.has(kekId)) {
      throw new EncryptionConfigError(`Trùng mã kek_id "${kekId}" trong cấu hình KEK.`);
    }
    const rawBytes = decodeBase64Key32(rawEncoded);
    if (!rawBytes) {
      throw new EncryptionConfigError(`KEK "${kekId}" phải là chuỗi base64 đúng 32 byte.`);
    }
    try {
      assertNoSecretCollision(kekId, rawEncoded, rawBytes, forbidden);
      const derived = deriveMasterKeyPair(kekId, rawBytes);
      keys.set(kekId, derived);
      active ??= derived;
    } finally {
      rawBytes.fill(0);
    }
  }

  if (!active) {
    throw new EncryptionConfigError('Phải khai báo ít nhất một KEK hợp lệ.');
  }
  return { active, keys };
}
