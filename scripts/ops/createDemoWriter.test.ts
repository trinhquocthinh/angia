import { createFamilyEnvelopeCrypto, deriveFamilySubkeys } from '@angia/crypto';
import { getTableColumns, getTableName } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { doseSlots, reminderRecipients, measurements } from '../../apps/api/src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { createDemoWriter } from './createDemoWriter.js';

const familyId = '11111111-1111-4111-8111-111111111111';
const profileId = '22222222-2222-4222-8222-222222222222';
const envelope = createFamilyEnvelopeCrypto(
  familyId,
  [deriveFamilySubkeys(Buffer.alloc(32, 7), familyId, 1)],
  1,
);

describe('Ghi hàng demo và thống kê hàng thực thêm', () => {
  it('Mã hóa trước INSERT, bỏ qua trùng và không dùng cột id ở bảng khóa ghép', async () => {
    const captured: Array<{ table: string; row: Record<string, unknown> }> = [];
    let conflict = false;
    const ignore = vi.fn();
    const tx = {
      insert: (table: typeof measurements) => ({
        values: (row: Record<string, unknown>) => {
          captured.push({ table: getTableName(table), row });
          const query = {
            onConflictDoNothing: () => {
              ignore();
              return query;
            },
            returning: async (selection: Record<string, unknown>) => {
              if (!getTableColumns(table).id) expect(selection.id).not.toBeUndefined();
              return conflict ? [] : [{ id: row.id ?? null }];
            },
          };
          return query;
        },
      }),
    } as unknown as FamilyScopedTx;
    const writer = createDemoWriter(tx, envelope);
    const id = await writer.insert(measurements, {
      familyId,
      healthProfileId: profileId,
      kind: 'blood_pressure',
      measuredOn: '2026-12-05',
      systolic: '123',
      manualWithoutSource: true,
    });
    const row = captured[0]!.row;
    expect(id).toBe(row.id);
    expect(
      envelope.openColumn(
        { familyId, ownerId: profileId, table: 'measurements', rowId: id!, column: 'systolic' },
        String(row.systolic),
      ),
    ).toBe('123');
    await writer.insert(
      doseSlots,
      { familyId, healthProfileId: profileId, slot: 'morning', timeOfDay: '07:30' },
      true,
    );
    expect(captured[1]!.row).not.toHaveProperty('id');
    conflict = true;
    await writer.insert(
      reminderRecipients,
      { familyId, healthProfileId: profileId, accountId: profileId },
      true,
    );
    expect(captured[2]!.row).not.toHaveProperty('id');
    expect(ignore).toHaveBeenCalledTimes(2);
    expect(writer.counts).toEqual({ measurements: 1, dose_slots: 1, reminder_recipients: 0 });
  });
});
