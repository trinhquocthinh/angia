import { generateFamilyDek, wrapFamilyDek, type HealthMasterKeyRing } from '@angia/crypto';
import type pg from 'pg';
import { withKeyAdminTransaction } from './keyAdminSession.js';

export interface ProvisionFamilyKeysResult {
  readonly totalFamilies: number;
  readonly provisioned: number;
  readonly alreadyProvisioned: number;
}

// Cấp DEK v1 ('active') cho mọi gia đình chưa có khóa đang hoạt động, chạy qua role _key_admin.
export async function provisionFamilyKeys(
  client: pg.Client,
  masterKeys: HealthMasterKeyRing,
): Promise<ProvisionFamilyKeysResult> {
  return withKeyAdminTransaction(client, async ({ client: tx, setFamilyScope }) => {
    const { rows: families } = await tx.query<{ id: string }>('SELECT id FROM public.families ORDER BY id');
    let provisioned = 0;
    let alreadyProvisioned = 0;

    for (const family of families) {
      await setFamilyScope(family.id);
      const { rows: existing } = await tx.query<{ dek_version: number }>(
        `SELECT dek_version FROM public.family_data_keys WHERE family_id = $1 AND state = 'active' LIMIT 1`,
        [family.id],
      );
      if (existing.length > 0) {
        alreadyProvisioned += 1;
        continue;
      }

      const dek = generateFamilyDek();
      try {
        const wrapped = wrapFamilyDek(masterKeys, { familyId: family.id, dekVersion: 1, dek });
        await tx.query(
          `INSERT INTO public.family_data_keys (family_id, dek_version, state, wrapping_mode, kek_id, wrapped_dek)
           VALUES ($1, 1, 'active', 'server_kek_v1', $2, $3)`,
          [family.id, wrapped.kekId, wrapped.wrappedDek],
        );
        provisioned += 1;
      } finally {
        dek.fill(0);
      }
    }

    return { totalFamilies: families.length, provisioned, alreadyProvisioned };
  });
}
