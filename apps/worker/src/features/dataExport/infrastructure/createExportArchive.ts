import { createSecretKey, type KeyObject } from 'node:crypto';
import type { Transform } from 'node:stream';
import type { S3Client } from '@aws-sdk/client-s3';
import {
  ANGIAE01_EXPORT_DEK_VERSION,
  buildAngiae01ExportAadPrefix,
  createAngiae01EncryptStream,
  generateExportDek,
  type HealthMasterKeyRing,
  wrapExportDek,
} from '@angia/crypto';
import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import type { DataExportDependencies } from '../application/ports.js';
import { createMultipartSink } from './createMultipartSink.js';

function createExportEncryptor(exportId: string, key: string, exportKey: KeyObject) {
  const chunks: Buffer[] = [];
  let streamError: Error | null = null;
  const stream = createAngiae01EncryptStream({
    dekVersion: ANGIAE01_EXPORT_DEK_VERSION,
    key: exportKey,
    aadPrefixBytes: buildAngiae01ExportAadPrefix(exportId, key),
  });
  stream.on('data', (chunk: Buffer) => chunks.push(chunk));
  stream.on('error', (error: Error) => {
    streamError = error;
  });
  return {
    stream,
    takeChunks: () => {
      if (streamError) throw streamError;
      return chunks.splice(0, chunks.length);
    },
  };
}

function closeEncryptStream(stream: Transform): Promise<void> {
  return new Promise((resolve, reject) => {
    stream.once('error', reject);
    stream.once('end', resolve);
    stream.end();
  });
}

export function createExportArchive(
  client: S3Client,
  bucket: string,
  masterKeys: HealthMasterKeyRing,
): DataExportDependencies['archive'] {
  return {
    write: async (exportId, key, entries) => {
      const dek = generateExportDek();
      let exportKey: KeyObject;
      let wrapped: { kekId: string; wrappedKey: Buffer };
      try {
        wrapped = wrapExportDek(masterKeys, { exportId, dek });
        exportKey = createSecretKey(dek);
      } finally {
        dek.fill(0);
      }
      const sink = await createMultipartSink(client, bucket, key);
      const encryptor = createExportEncryptor(exportId, key, exportKey);
      let zipError: Error | null = null;
      const zip = new Zip((error, data) => {
        if (error) zipError = error;
        else encryptor.stream.write(data);
      });
      const drain = async () => {
        if (zipError) throw zipError;
        for (const chunk of encryptor.takeChunks()) await sink.append(chunk);
      };
      try {
        for await (const entry of entries) {
          const file = entry.compress ? new ZipDeflate(entry.name) : new ZipPassThrough(entry.name);
          zip.add(file);
          for await (const chunk of entry.chunks) {
            file.push(chunk, false);
            await drain();
          }
          file.push(new Uint8Array(), true);
          await drain();
        }
        zip.end();
        if (zipError) throw zipError;
        await closeEncryptStream(encryptor.stream);
        for (const chunk of encryptor.takeChunks()) await sink.append(chunk);
        await sink.complete();
        return wrapped;
      } catch (error) {
        zip.terminate();
        encryptor.stream.destroy();
        await sink.abort().catch(() => undefined);
        throw error;
      }
    },
  };
}
