import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { FamilySubkeys } from './deriveFamilySubkeys.js';
import { EncryptionIntegrityError } from './errors.js';

const IV_BYTES = 12;
const TAG_BYTES = 16;
const ENC_TOKEN_RE = /^enc1\.([1-9][0-9]{0,4})\.([A-Za-z0-9_-]{38,})$/;

export interface ColumnAadContext {
  readonly familyId: string;
  readonly ownerId: string;
  readonly table: string;
  readonly rowId: string;
  readonly column: string;
}

export type FamilySubkeysSource = FamilySubkeys | ReadonlyMap<number, FamilySubkeys>;

function buildColumnAad(ctx: ColumnAadContext, dekVersion: number): Buffer {
  if (
    !ctx.familyId.trim() ||
    !ctx.ownerId.trim() ||
    !ctx.table.trim() ||
    !ctx.rowId.trim() ||
    !ctx.column.trim() ||
    !Number.isInteger(dekVersion) ||
    dekVersion < 1
  ) {
    throw new EncryptionIntegrityError('Ngữ cảnh AAD cột dữ liệu sức khỏe thiếu trường bắt buộc.');
  }
  return Buffer.from(
    JSON.stringify(['angia:col:v1', ctx.familyId, ctx.ownerId, ctx.table, ctx.rowId, ctx.column, dekVersion]),
    'utf8',
  );
}

function selectSubkeys(source: FamilySubkeysSource, dekVersion: number): FamilySubkeys | undefined {
  if (source instanceof Map) {
    return source.get(dekVersion);
  }
  const single = source as FamilySubkeys;
  return single.dekVersion === dekVersion ? single : undefined;
}

export function sealColumn(subkeys: FamilySubkeys, ctx: ColumnAadContext, plaintext: string): string {
  if (subkeys.familyId !== ctx.familyId) {
    throw new EncryptionIntegrityError('Khóa con gia đình không khớp familyId trong AAD.');
  }
  const aad = buildColumnAad(ctx, subkeys.dekVersion);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', subkeys.colKey, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc1.${subkeys.dekVersion}.${Buffer.concat([iv, ct, tag]).toString('base64url')}`;
}

export function openColumn(source: FamilySubkeysSource, ctx: ColumnAadContext, token: string): string {
  const match = ENC_TOKEN_RE.exec(token);
  if (!match) {
    throw new EncryptionIntegrityError('Định dạng bản mã cột phải theo chuẩn enc1.<ver>.<payload>.');
  }
  const dekVersion = Number(match[1]);
  const subkeys = selectSubkeys(source, dekVersion);
  if (!subkeys || subkeys.familyId !== ctx.familyId) {
    throw new EncryptionIntegrityError('Không có khóa giải mã phù hợp với phiên bản hoặc gia đình.');
  }
  const raw = Buffer.from(match[2]!, 'base64url');
  if (raw.byteLength < IV_BYTES + TAG_BYTES || raw.toString('base64url') !== match[2]) {
    throw new EncryptionIntegrityError('Payload bản mã enc1 bị cắt ngắn hoặc sai mã hóa base64url.');
  }
  const iv = raw.subarray(0, IV_BYTES);
  const ciphertext = raw.subarray(IV_BYTES, raw.byteLength - TAG_BYTES);
  const tag = raw.subarray(raw.byteLength - TAG_BYTES);
  const aad = buildColumnAad(ctx, dekVersion);
  try {
    const decipher = createDecipheriv('aes-256-gcm', subkeys.colKey, iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    throw new EncryptionIntegrityError('Xác thực AEAD cột dữ liệu thất bại.');
  }
}

export function sealJson(subkeys: FamilySubkeys, ctx: ColumnAadContext, value: unknown): string {
  return sealColumn(subkeys, ctx, JSON.stringify(value));
}

export function openJson<T>(source: FamilySubkeysSource, ctx: ColumnAadContext, token: string): T {
  return JSON.parse(openColumn(source, ctx, token)) as T;
}
