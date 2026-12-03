import { randomBytes, type KeyObject } from 'node:crypto';
import { EncryptionIntegrityError } from './errors.js';

export const ANGIAE01_MAGIC = Buffer.from('ANGIAE01', 'ascii');
export const ANGIAE01_HEADER_BYTES = 26;
export const ANGIAE01_CHUNK_BYTES = 65_536;
export const ANGIAE01_TAG_BYTES = 16;
const ANGIAE01_STREAM_ID_BYTES = 12;
export const ANGIAE01_MAX_ENC_CHUNK_BYTES = ANGIAE01_CHUNK_BYTES + ANGIAE01_TAG_BYTES;
export const ANGIAE01_CONTENT_TYPE = 'application/octet-stream';

const FAMILY_OBJECT_KEY_RE =
  /^families\/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\//;

export interface Angiae01Header {
  readonly dekVersion: number;
  readonly chunkSize: number;
  readonly streamId: Buffer;
  readonly headerBytes: Buffer;
}

export interface ActiveFamilyObjectKey {
  readonly dekVersion: number;
  readonly key: KeyObject;
}

export interface FamilyObjectKeyProvider {
  getActiveObjectKey(familyId: string): Promise<ActiveFamilyObjectKey>;
  getObjectKeyByVersion(familyId: string, dekVersion: number): Promise<KeyObject>;
}

export function angiae01EncryptedLength(plaintextLength: number): number {
  if (!Number.isInteger(plaintextLength) || plaintextLength < 0) {
    throw new EncryptionIntegrityError('Kích thước dữ liệu gốc ANGIAE01 không hợp lệ.');
  }
  const chunks = Math.max(1, Math.ceil(plaintextLength / ANGIAE01_CHUNK_BYTES));
  return ANGIAE01_HEADER_BYTES + plaintextLength + ANGIAE01_TAG_BYTES * chunks;
}

export function angiae01PlaintextLength(encryptedLength: number): number {
  if (!Number.isInteger(encryptedLength) || encryptedLength < ANGIAE01_HEADER_BYTES + ANGIAE01_TAG_BYTES) {
    throw new EncryptionIntegrityError('Kích thước bản mã ANGIAE01 không hợp lệ.');
  }
  const bodyLen = encryptedLength - ANGIAE01_HEADER_BYTES;
  if (bodyLen === ANGIAE01_TAG_BYTES) {
    return 0;
  }
  const remainder = bodyLen % ANGIAE01_MAX_ENC_CHUNK_BYTES;
  if (remainder >= 1 && remainder <= ANGIAE01_TAG_BYTES) {
    throw new EncryptionIntegrityError('Độ dài bản mã ANGIAE01 không hợp lệ theo ranh giới chunk 64 KiB.');
  }
  const chunks = Math.ceil(bodyLen / ANGIAE01_MAX_ENC_CHUNK_BYTES);
  return bodyLen - ANGIAE01_TAG_BYTES * chunks;
}

export function encodeAngiae01Header(dekVersion: number, streamId?: Uint8Array): Buffer {
  if (!Number.isInteger(dekVersion) || dekVersion < 0 || dekVersion > 0xffff) {
    throw new EncryptionIntegrityError(
      'Phiên bản dek_version trong header ANGIAE01 phải nằm trong 0..65535.',
    );
  }
  const id = streamId ? Buffer.from(streamId) : randomBytes(ANGIAE01_STREAM_ID_BYTES);
  if (id.byteLength !== ANGIAE01_STREAM_ID_BYTES) {
    throw new EncryptionIntegrityError('stream_id trong header ANGIAE01 phải đúng 12 byte.');
  }
  const header = Buffer.allocUnsafe(ANGIAE01_HEADER_BYTES);
  ANGIAE01_MAGIC.copy(header, 0);
  header.writeUInt16BE(dekVersion, 8);
  header.writeUInt32BE(ANGIAE01_CHUNK_BYTES, 10);
  id.copy(header, 14);
  return header;
}

export function parseAngiae01Header(buf: Uint8Array): Angiae01Header {
  if (buf.byteLength < ANGIAE01_HEADER_BYTES) {
    throw new EncryptionIntegrityError('Header ANGIAE01 thiếu byte bắt buộc.');
  }
  const headerBytes = Buffer.from(buf.subarray(0, ANGIAE01_HEADER_BYTES));
  if (!headerBytes.subarray(0, 8).equals(ANGIAE01_MAGIC)) {
    throw new EncryptionIntegrityError('Sai magic header ANGIAE01.');
  }
  const dekVersion = headerBytes.readUInt16BE(8);
  const chunkSize = headerBytes.readUInt32BE(10);
  if (chunkSize !== ANGIAE01_CHUNK_BYTES) {
    throw new EncryptionIntegrityError('chunk_size trong header ANGIAE01 phải bằng 65536.');
  }
  const streamId = Buffer.from(headerBytes.subarray(14, ANGIAE01_HEADER_BYTES));
  return { dekVersion, chunkSize, streamId, headerBytes };
}

export function deriveAngiae01ChunkIv(streamId: Uint8Array, chunkIndex: number): Buffer {
  if (streamId.byteLength !== ANGIAE01_STREAM_ID_BYTES) {
    throw new EncryptionIntegrityError('stream_id không đúng 12 byte.');
  }
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 0xffff_ffff) {
    throw new EncryptionIntegrityError('Chỉ số chunk ANGIAE01 vượt phạm vi uint32.');
  }
  const iv = Buffer.from(streamId);
  iv.writeUInt32BE((iv.readUInt32BE(8) ^ chunkIndex) >>> 0, 8);
  return iv;
}

export function buildAngiae01ObjectAadPrefix(familyId: string, objectKey: string): Buffer {
  if (!familyId.trim() || !objectKey.trim()) {
    throw new EncryptionIntegrityError('Thiếu familyId hoặc objectKey khi dựng AAD ANGIAE01.');
  }
  return Buffer.from(JSON.stringify(['angia:obj:v1', familyId, objectKey]), 'utf8');
}

export function buildAngiae01ExportAadPrefix(exportId: string, objectKey: string): Buffer {
  if (!exportId.trim() || !objectKey.trim()) {
    throw new EncryptionIntegrityError('Thiếu exportId hoặc objectKey khi dựng AAD gói xuất.');
  }
  return Buffer.from(JSON.stringify(['angia:export:v1', exportId, objectKey]), 'utf8');
}

export function buildAngiae01SpoolAadPrefix(spoolId: string): Buffer {
  if (!spoolId.trim()) {
    throw new EncryptionIntegrityError('Thiếu spoolId khi dựng AAD tệp tạm.');
  }
  return Buffer.from(JSON.stringify(['angia:spool:v1', spoolId]), 'utf8');
}

export function buildAngiae01ChunkAad(
  headerBytes: Uint8Array,
  domainMetaBytes: Uint8Array,
  chunkIndex: number,
  isFinal: boolean,
): Buffer {
  const trailer = Buffer.allocUnsafe(5);
  trailer.writeUInt32BE(chunkIndex, 0);
  trailer.writeUInt8(isFinal ? 1 : 0, 4);
  return Buffer.concat([headerBytes, domainMetaBytes, trailer]);
}

export function extractFamilyIdFromObjectKey(objectKey: string): string {
  const match = FAMILY_OBJECT_KEY_RE.exec(objectKey);
  if (!match) {
    throw new EncryptionIntegrityError('Khóa object S3 không chứa tiền tố families/<uuid> hợp lệ.');
  }
  return match[1]!;
}
