import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { HEALTH_TABLE_CRYPTO_SPECS } from '../../apps/api/src/ops/healthTableCryptoSpecs.js';
import { computeUpdatesForRow } from '../../apps/api/src/ops/transformFamilyTableRows.js';
import { SeedFakeError } from './SeedFakeError.js';

export function sealSeedRow<T extends object>(
  envelope: FamilyEnvelopeCrypto,
  table: string,
  camelRow: T,
): T & Record<string, unknown> {
  const spec = HEALTH_TABLE_CRYPTO_SPECS.find((s) => s.table === table);
  if (!spec) return camelRow as T & Record<string, unknown>;
  const row: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(camelRow)) {
    const snake = key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    row[snake] = value == null ? null : typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
  if (!row.id || !row[spec.ownerCol]) throw new SeedFakeError('Hàng seed thiếu ID hoặc ID chủ sở hữu AAD.');
  const updates = computeUpdatesForRow(envelope, envelope.familyId, spec, row, false);
  const result = { ...camelRow } as T & Record<string, unknown>;
  for (const [key, value] of Object.entries(updates)) {
    const camel = key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
    Object.assign(result, { [camel]: value });
  }
  return result;
}
