import { generateFamilyDek, wrapFamilyDek, type HealthMasterKeyRing } from '@angia/crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import type pg from 'pg';
import { loadFamilyEnvelope, withKeyAdminTransaction } from './keyAdminSession.js';
import { reencryptFamilyS3Objects } from './reencryptFamilyS3Objects.js';
import { transformFamilyTableRows } from './transformFamilyTableRows.js';

export interface RotateDekResult {
  readonly familyId: string;
  readonly previousVersion: number | null;
  readonly newVersion: number;
  readonly rowsReencrypted: number;
  readonly objectsReencrypted: number;
}

async function prepareNextDekVersion(
  client: pg.Client,
  masterKeys: HealthMasterKeyRing,
  familyId: string,
): Promise<{ previousVersion: number | null; newVersion: number }> {
  return withKeyAdminTransaction(client, async ({ client: tx, setFamilyScope }) => {
    const fam = await tx.query<{ id: string }>('SELECT id FROM public.families WHERE id = $1', [familyId]);
    if (fam.rows.length === 0) throw new Error(`Không tìm thấy gia đình ${familyId}.`);
    await setFamilyScope(familyId);

    const { rows } = await tx.query<{ dek_version: number; state: string }>(
      `SELECT dek_version, state FROM public.family_data_keys WHERE family_id = $1 ORDER BY dek_version DESC FOR UPDATE`,
      [familyId],
    );
    const decryptOnlyRow = rows.find((r) => r.state === 'decrypt_only');
    const activeRow = rows.find((r) => r.state === 'active');
    if (decryptOnlyRow && activeRow) {
      return { previousVersion: decryptOnlyRow.dek_version, newVersion: activeRow.dek_version };
    }

    const previousVersion = activeRow?.dek_version ?? null;
    const newVersion = (rows[0]?.dek_version ?? 0) + 1;
    if (previousVersion !== null) {
      await tx.query(
        `UPDATE public.family_data_keys SET state = 'decrypt_only', rotated_at = now()
         WHERE family_id = $1 AND dek_version = $2`,
        [familyId, previousVersion],
      );
    }
    const dek = generateFamilyDek();
    try {
      const wrapped = wrapFamilyDek(masterKeys, { familyId, dekVersion: newVersion, dek });
      await tx.query(
        `INSERT INTO public.family_data_keys (family_id, dek_version, state, wrapping_mode, kek_id, wrapped_dek)
         VALUES ($1, $2, 'active', 'server_kek_v1', $3, $4)`,
        [familyId, newVersion, wrapped.kekId, wrapped.wrappedDek],
      );
    } finally {
      dek.fill(0);
    }
    return { previousVersion, newVersion };
  });
}

// Xoay DEK cho riêng một gia đình: active cũ -> decrypt_only, sinh version mới -> mã hóa lại DB/S3 -> retired.
export async function rotateDek(opts: {
  client: pg.Client;
  s3: S3Client;
  bucket: string;
  masterKeys: HealthMasterKeyRing;
  familyId: string;
}): Promise<RotateDekResult> {
  const { previousVersion, newVersion } = await prepareNextDekVersion(
    opts.client,
    opts.masterKeys,
    opts.familyId,
  );
  const envelope = await loadFamilyEnvelope(opts.client, opts.masterKeys, opts.familyId);
  const rowsReencrypted = await transformFamilyTableRows({
    client: opts.client,
    envelope,
    reencryptToActive: true,
  });
  const objectsReencrypted = await reencryptFamilyS3Objects({
    client: opts.client,
    s3: opts.s3,
    bucket: opts.bucket,
    envelope,
    reencryptToActive: true,
  });
  await withKeyAdminTransaction(opts.client, async ({ client: tx, setFamilyScope }) => {
    await setFamilyScope(opts.familyId);
    await tx.query(
      `UPDATE public.family_data_keys SET state = 'retired', rotated_at = now()
       WHERE family_id = $1 AND state = 'decrypt_only'`,
      [opts.familyId],
    );
  });
  return { familyId: opts.familyId, previousVersion, newVersion, rowsReencrypted, objectsReencrypted };
}
