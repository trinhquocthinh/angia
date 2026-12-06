import { createFamilyEnvelopeCrypto, deriveFamilySubkeys } from '@angia/crypto';
import { getTableName } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { vi } from 'vitest';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';

export function seedDemoTestFixture() {
  const familyId = '11111111-1111-4111-8111-111111111111';
  const ownerId = '22222222-2222-4222-8222-222222222222';
  const linkedId = '33333333-3333-4333-8333-333333333333';
  const profiles = [
    '44444444-4444-4444-8444-444444444444',
    '55555555-5555-4555-8555-555555555555',
    '66666666-6666-4666-8666-666666666666',
  ];
  const envelope = createFamilyEnvelopeCrypto(
    familyId,
    [deriveFamilySubkeys(Buffer.alloc(32, 7), familyId, 1)],
    1,
  );
  const rows: Record<string, Array<Record<string, unknown>>> = {};
  const members = [
    { id: ownerId, displayName: 'Chủ hộ mẫu', familyRole: 'main', healthProfileId: null },
    { id: linkedId, displayName: 'Thành viên mẫu', familyRole: 'member', healthProfileId: profiles[0] },
  ];
  const ignored: string[] = [];
  const tx = {
    select: () => ({
      from: (table: PgTable) => ({
        where: async () => {
          const name = getTableName(table);
          if (name === 'health_profiles')
            return profiles.map((id, i) => ({ id, vitalsEnabled: i === 0 ? true : i === 1 ? null : false }));
          if (name === 'accounts') return members;
          return [];
        },
      }),
    }),
    insert: (table: PgTable) => ({
      values: (row: Record<string, unknown>) => {
        const name = getTableName(table);
        (rows[name] ??= []).push(row);
        const query = {
          onConflictDoNothing: () => {
            ignored.push(name);
            return query;
          },
          returning: async () => [{ id: row.id ?? null }],
          then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve(undefined)),
        };
        return query;
      },
    }),
  } as unknown as FamilyScopedTx;
  return {
    familyId,
    ownerId,
    linkedId,
    profiles,
    envelope,
    rows,
    ignored,
    tx,
    upload: vi.fn(async () => undefined),
  };
}
