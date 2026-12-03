import {
  type HealthMasterKeyRing,
  unwrapExportDek,
  unwrapFamilyDek,
  wrapExportDek,
  wrapFamilyDek,
} from '@angia/crypto';
import type pg from 'pg';
import { withKeyAdminTransaction, type KeyAdminTxContext } from './keyAdminSession.js';

export interface RotateKekResult {
  readonly targetKekId: string;
  readonly familyKeysRotated: number;
  readonly dataExportsRotated: number;
}

async function rotateFamilyDataKeys(
  ctx: KeyAdminTxContext,
  masterKeys: HealthMasterKeyRing,
  targetKekId: string,
): Promise<number> {
  const { rows: families } = await ctx.client.query<{ id: string }>(
    'SELECT id FROM public.families ORDER BY id',
  );
  let rotated = 0;
  for (const family of families) {
    await ctx.setFamilyScope(family.id);
    const { rows: keyRows } = await ctx.client.query<{
      dek_version: number;
      kek_id: string;
      wrapped_dek: Uint8Array;
    }>(
      `SELECT dek_version, kek_id, wrapped_dek
       FROM public.family_data_keys
       WHERE family_id = $1
         AND wrapping_mode = 'server_kek_v1'
         AND state IN ('active', 'decrypt_only')
         AND kek_id <> $2
       FOR UPDATE`,
      [family.id, targetKekId],
    );
    for (const row of keyRows) {
      const dek = unwrapFamilyDek(masterKeys, {
        familyId: family.id,
        dekVersion: row.dek_version,
        kekId: row.kek_id,
        wrappedDek: row.wrapped_dek,
      });
      try {
        const rewrapped = wrapFamilyDek(masterKeys, {
          familyId: family.id,
          dekVersion: row.dek_version,
          dek,
        });
        await ctx.client.query(
          `UPDATE public.family_data_keys
           SET kek_id = $3, wrapped_dek = $4, rotated_at = now()
           WHERE family_id = $1 AND dek_version = $2`,
          [family.id, row.dek_version, rewrapped.kekId, rewrapped.wrappedDek],
        );
        rotated += 1;
      } finally {
        dek.fill(0);
      }
    }
  }
  return rotated;
}

async function rotateReadyDataExports(
  client: pg.Client,
  masterKeys: HealthMasterKeyRing,
  targetKekId: string,
): Promise<number> {
  const { rows } = await client.query<{ id: string; kek_id: string; wrapped_key: Uint8Array }>(
    `SELECT id, kek_id, wrapped_key
     FROM public.data_exports
     WHERE status = 'ready' AND kek_id IS NOT NULL AND wrapped_key IS NOT NULL AND kek_id <> $1
     FOR UPDATE`,
    [targetKekId],
  );
  let rotated = 0;
  for (const row of rows) {
    const dek = unwrapExportDek(masterKeys, {
      exportId: row.id,
      kekId: row.kek_id,
      wrappedKey: row.wrapped_key,
    }).export();
    try {
      const rewrapped = wrapExportDek(masterKeys, { exportId: row.id, dek });
      await client.query(`UPDATE public.data_exports SET kek_id = $2, wrapped_key = $3 WHERE id = $1`, [
        row.id,
        rewrapped.kekId,
        rewrapped.wrappedKey,
      ]);
      rotated += 1;
    } finally {
      dek.fill(0);
    }
  }
  return rotated;
}

// Bọc lại toàn bộ family_data_keys và data_exports 'ready' sang KEK mới qua role _key_admin.
export async function rotateKek(opts: {
  client: pg.Client;
  masterKeys: HealthMasterKeyRing;
}): Promise<RotateKekResult> {
  const targetKekId = opts.masterKeys.active.kekId;
  return withKeyAdminTransaction(opts.client, async (ctx) => {
    const familyKeysRotated = await rotateFamilyDataKeys(ctx, opts.masterKeys, targetKekId);
    const dataExportsRotated = await rotateReadyDataExports(ctx.client, opts.masterKeys, targetKekId);
    return { targetKekId, familyKeysRotated, dataExportsRotated };
  });
}
