import type { FamilyEnvelopeCrypto, HealthMasterKeyRing } from '@angia/crypto';
import {
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
  ListMultipartUploadsCommand,
  ListObjectsV2Command,
  type S3Client,
} from '@aws-sdk/client-s3';
import { isReferencedS3ObjectValid, type ReadyExportVerifyMeta } from './verifyAngiae01S3Object.js';

export interface S3BucketAuditResult {
  readonly totalScanned: number;
  readonly unencryptedObjects: number;
  readonly missingReferencedObjects: readonly string[];
  readonly orphanObjects: readonly string[];
  readonly abortedMultipartUploads: number;
}

async function abortAllIncompleteMultiparts(s3: S3Client, bucket: string): Promise<number> {
  let aborted = 0;
  let keyMarker: string | undefined;
  let uploadIdMarker: string | undefined;
  do {
    const page = await s3.send(
      new ListMultipartUploadsCommand({
        Bucket: bucket,
        KeyMarker: keyMarker,
        UploadIdMarker: uploadIdMarker,
      }),
    );
    for (const upload of page.Uploads ?? []) {
      if (!upload.Key || !upload.UploadId) continue;
      await s3.send(
        new AbortMultipartUploadCommand({ Bucket: bucket, Key: upload.Key, UploadId: upload.UploadId }),
      );
      aborted += 1;
    }
    keyMarker = page.IsTruncated ? page.NextKeyMarker : undefined;
    uploadIdMarker = page.IsTruncated ? page.NextUploadIdMarker : undefined;
  } while (keyMarker);
  return aborted;
}

function collectMissingKeys(
  referencedDocKeys: ReadonlySet<string>,
  readyExportsByKey: ReadonlyMap<string, ReadyExportVerifyMeta>,
  seenReferenced: ReadonlySet<string>,
): string[] {
  const missing: string[] = [];
  for (const key of referencedDocKeys) {
    if (!seenReferenced.has(key)) missing.push(key);
  }
  for (const key of readyExportsByKey.keys()) {
    if (!seenReferenced.has(key)) missing.push(key);
  }
  return missing.sort();
}

export async function verifyS3BucketEncryption(opts: {
  s3: S3Client;
  bucket: string;
  masterKeys: HealthMasterKeyRing;
  envelopes: ReadonlyMap<string, FamilyEnvelopeCrypto>;
  referencedDocKeys: ReadonlySet<string>;
  readyExportsByKey: ReadonlyMap<string, ReadyExportVerifyMeta>;
  purgeOrphans: boolean;
}): Promise<S3BucketAuditResult> {
  const abortedMultipartUploads = opts.purgeOrphans
    ? await abortAllIncompleteMultiparts(opts.s3, opts.bucket)
    : 0;
  let totalScanned = 0;
  let unencryptedObjects = 0;
  const orphanObjects: string[] = [];
  const seenReferenced = new Set<string>();
  let token: string | undefined;

  do {
    const page = await opts.s3.send(
      new ListObjectsV2Command({ Bucket: opts.bucket, ContinuationToken: token }),
    );
    for (const item of page.Contents ?? []) {
      if (!item.Key) continue;
      totalScanned += 1;
      const isReferenced = opts.referencedDocKeys.has(item.Key) || opts.readyExportsByKey.has(item.Key);
      if (!isReferenced) {
        if (opts.purgeOrphans)
          await opts.s3.send(new DeleteObjectCommand({ Bucket: opts.bucket, Key: item.Key }));
        else orphanObjects.push(item.Key);
        continue;
      }
      seenReferenced.add(item.Key);
      if (
        !(await isReferencedS3ObjectValid({
          s3: opts.s3,
          bucket: opts.bucket,
          key: item.Key,
          objectSize: item.Size ?? 0,
          masterKeys: opts.masterKeys,
          envelopes: opts.envelopes,
          readyExportsByKey: opts.readyExportsByKey,
        }))
      ) {
        unencryptedObjects += 1;
      }
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);

  return {
    totalScanned,
    unencryptedObjects,
    missingReferencedObjects: collectMissingKeys(
      opts.referencedDocKeys,
      opts.readyExportsByKey,
      seenReferenced,
    ),
    orphanObjects,
    abortedMultipartUploads,
  };
}
