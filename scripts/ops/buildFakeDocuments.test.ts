import { describe, expect, it } from 'vitest';
import { extractionPayloadSchema } from '../../packages/contracts/src/extraction/extractionPayloadSchema.js';
import { buildFakeDocuments } from './buildFakeDocuments.js';
import { buildFakeProfileRows } from './generateFakeCredentials.js';

describe('Dữ liệu giấy tờ mẫu cho hai nhà', () => {
  it('tạo ba chứng từ đã duyệt và hai bản OCR chờ duyệt đúng hợp đồng', () => {
    const documents = buildFakeDocuments('2026-12-05');
    expect(documents.filter((d) => d.status === 'approved')).toHaveLength(3);
    const pending = documents.filter((d) => d.status === 'pending_review');
    expect(pending.map((d) => d.payload.type)).toEqual(['prescription', 'lab_result']);
    expect(pending[0]!.payload).toMatchObject({ items: expect.any(Array) });
    if (pending[0]!.payload.type === 'prescription') expect(pending[0]!.payload.items).toHaveLength(3);
    for (const document of documents) {
      expect(extractionPayloadSchema.safeParse(document.payload).success).toBe(true);
      expect(document.imageLines.length).toBeGreaterThan(1);
    }
    expect(documents[2]!.payload).toMatchObject({
      type: 'prescription',
      issuedDate: '2026-12-05',
      revisitDate: '2026-12-12',
      items: [],
    });
  });

  it.each(['A', 'B'] as const)('Nhà %s có hai người lớn chưa liên kết và trẻ em ở cuối', (key) => {
    const rows = buildFakeProfileRows(
      { key, id: 'family', ownerId: 'owner', ownerDisplayName: 'Chủ nhà mẫu' },
      [{ id: 'owner', displayName: 'Chủ nhà mẫu', birthYear: 1980 }],
      new Date('2026-12-05T00:00:00Z'),
      2026,
    );
    expect(rows.slice(1).filter((r) => r.vitalsEnabled)).toHaveLength(2);
    expect(rows.at(-1)).toMatchObject({ vitalsEnabled: false, consentBasis: 'guardian' });
  });
});
