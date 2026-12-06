import { createFamilyEnvelopeCrypto, deriveFamilySubkeys } from '@angia/crypto';
import { describe, expect, it } from 'vitest';
import { sealSeedRow } from './sealSeedRow.js';

const familyId = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
const profileId = '33333333-3333-4333-8333-333333333333';
const envelope = createFamilyEnvelopeCrypto(
  familyId,
  [deriveFamilySubkeys(Buffer.alloc(32, 7), familyId, 1)],
  1,
);
const ctx = (table: string, ownerId: string, column: string) => ({
  familyId,
  ownerId,
  table,
  rowId: id,
  column,
});

describe('Đóng gói hàng seed trước khi ghi', () => {
  it('Mã hóa số và văn bản, giữ nguyên cột ngoài đặc tả', () => {
    const row = sealSeedRow(envelope, 'measurements', {
      id,
      healthProfileId: profileId,
      systolic: 123,
      measuredTime: '07:30',
      manualWithoutSource: true,
    });
    expect(
      envelope.openColumn(ctx('measurements', profileId, 'systolic'), row.systolic as unknown as string),
    ).toBe('123');
    expect(envelope.openColumn(ctx('measurements', profileId, 'measured_time'), row.measuredTime)).toBe(
      '07:30',
    );
    expect(row.manualWithoutSource).toBe(true);
  });
  it('Điền blind index và dùng prescription_id làm chủ sở hữu AAD', () => {
    const row = sealSeedRow(envelope, 'prescription_items', {
      id,
      prescriptionId: profileId,
      name: 'Thuốc mẫu',
    });
    expect(envelope.openColumn(ctx('prescription_items', profileId, 'name'), row.name)).toBe('Thuốc mẫu');
    expect(row.nameNormalized).toBe(
      envelope.blindIndex('prescription_items', 'name_normalized', 'Thuốc mẫu'),
    );
  });
  it('Mã hóa JSON với source_document_id và giữ nguyên null', () => {
    const row = sealSeedRow(envelope, 'extractions', {
      id,
      sourceDocumentId: profileId,
      payload: JSON.stringify({ type: 'prescription' }),
      costUsd: '0',
      note: null,
    });
    expect(envelope.openJson(ctx('extractions', profileId, 'payload'), row.payload)).toEqual({
      type: 'prescription',
    });
    expect(row.note).toBeNull();
  });
  it('Giữ nguyên bảng ngoài đặc tả và từ chối thiếu ID', () => {
    const row = { id, displayName: 'Tài khoản mẫu' };
    expect(sealSeedRow(envelope, 'accounts', row)).toBe(row);
    expect(() => sealSeedRow(envelope, 'measurements', { healthProfileId: profileId })).toThrow();
  });
});
