import { describe, expect, it } from 'vitest';
import { extractionPayloadSchema } from '../../packages/contracts/src/extraction/extractionPayloadSchema.js';
import { buildDemoDocuments } from './buildDemoDocuments.js';

describe('Chứng từ demo theo hợp đồng OCR', () => {
  it.each([7, 28, 56])('Sinh đủ năm chứng từ đúng ngày cho %i ngày', (days) => {
    const documents = buildDemoDocuments('2026-12-06', days);
    expect(documents).toHaveLength(5);
    expect(documents.filter((d) => d.status === 'approved')).toHaveLength(4);
    expect(documents[4]).toMatchObject({ status: 'pending_review', date: '2026-12-05' });
    for (const document of documents)
      expect(extractionPayloadSchema.safeParse(document.payload).success).toBe(true);
    const prescription = documents[0]!.payload;
    if (prescription.type !== 'prescription') throw new Error('Thiếu đơn thuốc');
    expect(prescription.items).toHaveLength(3);
    expect(prescription.items[0]).toMatchObject({ slots: ['morning'], durationDays: days + 28 });
    expect(prescription.items[1]).toMatchObject({ slots: ['morning', 'evening'] });
    expect(prescription.items[2]).toMatchObject({ slots: [], longTerm: true, note: 'Cách 4-6 giờ' });
    expect(prescription.revisitDate).toBe('2026-12-09');
    expect(documents[2]!.date).toBe('2026-11-29');
    expect(documents[3]!.payload).toMatchObject({ items: [], revisitDate: '2026-12-09' });
  });
});
