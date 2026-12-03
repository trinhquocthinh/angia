import type { FamilyEnvelopeCrypto, HealthMasterKeyRing } from '@angia/crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import type pg from 'pg';
import { assertNoAdherenceUpgradeCollisions } from './assertNoAdherenceUpgradeCollisions.js';
import { loadFamilyEnvelope } from './keyAdminSession.js';
import { reencryptFamilyS3Objects } from './reencryptFamilyS3Objects.js';
import { transformFamilyTableRows } from './transformFamilyTableRows.js';

export interface EncryptHealthDataResult {
  readonly familiesProcessed: number;
  readonly rowsEncrypted: number;
  readonly objectsEncrypted: number;
}

// Mã hóa idempotent theo lô (FOR UPDATE) toàn bộ 15 bảng + extractions + source_documents + object S3.
export async function encryptHealthData(opts: {
  client: pg.Client;
  s3: S3Client;
  bucket: string;
  masterKeys: HealthMasterKeyRing;
}): Promise<EncryptHealthDataResult> {
  const { rows: families } = await opts.client.query<{ id: string }>(
    'SELECT id FROM public.families ORDER BY id',
  );
  const envelopes = new Map<string, FamilyEnvelopeCrypto>();
  for (const family of families) {
    envelopes.set(family.id, await loadFamilyEnvelope(opts.client, opts.masterKeys, family.id));
  }
  await assertNoAdherenceUpgradeCollisions(opts.client, envelopes);

  let rowsEncrypted = 0;
  let objectsEncrypted = 0;

  for (const family of families) {
    const envelope = envelopes.get(family.id)!;
    rowsEncrypted += await transformFamilyTableRows({
      client: opts.client,
      envelope,
      reencryptToActive: false,
    });
    objectsEncrypted += await reencryptFamilyS3Objects({
      client: opts.client,
      s3: opts.s3,
      bucket: opts.bucket,
      envelope,
      reencryptToActive: false,
    });
  }

  return { familiesProcessed: families.length, rowsEncrypted, objectsEncrypted };
}
