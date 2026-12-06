import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { ANGIAE01_CONTENT_TYPE, decryptAngiae01StreamToBuffer } from '@angia/crypto';
import { describe, expect, it } from 'vitest';
import { HEALTH_TABLE_CRYPTO_SPECS } from '../../apps/api/src/ops/healthTableCryptoSpecs.js';
import { envelopeToObjectKeyProvider } from '../../apps/api/src/ops/keyAdminSession.js';
import { extractionPayloadSchema } from '../../packages/contracts/src/extraction/extractionPayloadSchema.js';
import { seedDemoFamily } from './seedDemoFamily.js';
import { seedDemoTestFixture } from './seedDemoTestFixture.js';

async function seed() {
  const fixture = seedDemoTestFixture();
  const report = await seedDemoFamily({
    tx: fixture.tx,
    envelope: fixture.envelope,
    ownerAccountId: fixture.ownerId,
    weeks: 4,
    now: new Date('2026-12-05T18:00:00Z'),
    upload: fixture.upload,
  });
  return { ...fixture, report };
}

describe('Nạp gia đình demo không kết nối DB hoặc S3', () => {
  it('Tách hồ sơ trẻ em, chọn đúng người xác nhận và thống kê hàng', async () => {
    const f = await seed();
    expect(f.report.images).toBe(10);
    expect(f.rows.reminders).toHaveLength(112);
    expect(f.rows.lab_results).toHaveLength(12);
    expect(f.rows.source_documents).toHaveLength(10);
    expect(f.rows.temperature_readings?.filter((r) => r.healthProfileId === f.profiles[2])).toHaveLength(14);
    expect(f.rows.measurements?.some((r) => r.healthProfileId === f.profiles[2])).toBe(false);
    const linked = f.rows.dose_confirmations!.filter((r) => r.healthProfileId === f.profiles[0]);
    const dependent = f.rows.dose_confirmations!.filter((r) => r.healthProfileId === f.profiles[1]);
    expect(linked.every((r) => r.confirmedByAccountId === f.linkedId)).toBe(true);
    expect(dependent.every((r) => r.confirmedByAccountId === f.ownerId)).toBe(true);
    for (const row of [...linked, ...dependent]) {
      const value = f.envelope.openColumn(
        {
          familyId: f.familyId,
          ownerId: String(row.healthProfileId),
          rowId: String(row.id),
          table: 'dose_confirmations',
          column: 'confirmed_by_name',
        },
        String(row.confirmedByName),
      );
      expect(value).toBe(row.confirmedByAccountId === f.linkedId ? 'Thành viên mẫu' : 'Chủ hộ mẫu');
    }
    expect(f.ignored).toEqual(
      expect.arrayContaining([
        'dose_slots',
        'reminder_recipients',
        'reminders',
        'dose_confirmations',
        'pain_issues',
      ]),
    );
    for (const [table, rows] of Object.entries(f.rows)) expect(f.report.counts[table]).toBe(rows.length);
  });
  it('Mã hóa mọi cột thuộc đặc tả và liên kết nguồn đã duyệt', async () => {
    const f = await seed();
    const camel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
    for (const spec of HEALTH_TABLE_CRYPTO_SPECS)
      for (const row of f.rows[spec.table] ?? []) {
        for (const col of [...spec.textCols, ...spec.numCols, ...spec.jsonCols]) {
          if (row[camel(col)] != null) expect(row[camel(col)]).toMatch(/^enc1\./);
        }
        if (spec.blindIndex) expect(row[camel(spec.blindIndex.targetCol)]).toMatch(/^hmac1\./);
      }
    for (const row of f.rows.extractions!) {
      const payload = f.envelope.openJson(
        {
          familyId: f.familyId,
          ownerId: String(row.sourceDocumentId),
          rowId: String(row.id),
          table: 'extractions',
          column: 'payload',
        },
        String(row.payload),
      );
      expect(extractionPayloadSchema.safeParse(payload).success).toBe(true);
    }
    for (const row of [...f.rows.prescriptions!, ...f.rows.lab_results!]) {
      expect(row.manualWithoutSource).toBe(false);
      const document = f.rows.source_documents!.find((d) => d.id === row.sourceDocumentId);
      expect(document?.status).toBe('approved');
    }
  });
  it('Ảnh là ANGIAE01, hash dùng plaintext và kích thước khớp API', async () => {
    const f = await seed();
    expect(f.upload).toHaveBeenCalledTimes(10);
    for (const [key, bytes, contentType] of f.upload.mock.calls as unknown as Array<
      [string, Buffer, string]
    >) {
      expect(contentType).toBe(ANGIAE01_CONTENT_TYPE);
      const plaintext = await decryptAngiae01StreamToBuffer({
        source: Readable.from([bytes]),
        familyId: f.familyId,
        objectKey: key,
        keyProvider: envelopeToObjectKeyProvider(f.envelope),
      });
      const doc = f.rows.source_documents!.find((r) => r.imageKey === key)!;
      expect(doc.sizeBytes).toBe(plaintext.length);
      expect(doc.mimeType).toBe('image/jpeg');
      expect(doc.imageSha256).toBe(
        f.envelope.sha256BlindIndex(
          'source_documents',
          'image_sha256',
          createHash('sha256').update(plaintext).digest('hex'),
        ),
      );
    }
  });
});
