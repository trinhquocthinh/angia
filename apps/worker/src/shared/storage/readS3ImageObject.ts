import {
  Angiae01PlaintextLimitError,
  decryptAngiae01StreamToBuffer,
  extractFamilyIdFromObjectKey,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import type { Readable } from 'node:stream';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

// Đọc object S3 tối đa 10 MiB vào Buffer (giải mã ANGIAE01 khi có keyProvider), hủy luồng ngay nếu vượt ngưỡng.
export async function readS3ImageObject(
  body: Readable | AsyncIterable<Uint8Array>,
  key: string,
  createLimitError: () => Error,
  crypto?: FamilyObjectKeyProvider,
): Promise<Buffer> {
  if (crypto) {
    try {
      return await decryptAngiae01StreamToBuffer({
        source: body,
        familyId: extractFamilyIdFromObjectKey(key),
        objectKey: key,
        keyProvider: crypto,
        maxPlaintextBytes: MAX_IMAGE_BYTES,
      });
    } catch (error) {
      if (error instanceof Angiae01PlaintextLimitError) throw createLimitError();
      throw error;
    }
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > MAX_IMAGE_BYTES) throw createLimitError();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}
