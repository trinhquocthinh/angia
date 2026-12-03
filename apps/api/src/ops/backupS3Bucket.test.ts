import { PassThrough, Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createOpsTestS3Client } from '@src/shared/test/createOpsTestS3Client.js';
import { exportS3BucketArchive, restoreS3BucketArchive } from './backupS3Bucket.js';

describe('TC-952: sao lưu và khôi phục streaming bucket S3 (ANGIAS3B)', () => {
  it('exportS3BucketArchive + restoreS3BucketArchive bảo toàn nguyên vẹn byte, ContentType và dọn key phát sinh sau cutover', async () => {
    const srcS3 = createOpsTestS3Client();
    srcS3.objects.set('families/f1/doc/a.jpg', {
      body: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]),
      contentType: 'image/jpeg',
    });
    srcS3.objects.set('families/f2/doc/empty.bin', {
      body: Buffer.alloc(0),
      contentType: 'application/octet-stream',
    });

    const sink = new PassThrough();
    const chunks: Buffer[] = [];
    sink.on('data', (c: Buffer) => chunks.push(c));

    const exported = await exportS3BucketArchive(srcS3.client, 'angia-prod', sink);
    expect(exported).toEqual({ objectsExported: 2, totalBytes: 8 });
    const archive = Buffer.concat(chunks);
    expect(archive.subarray(0, 8).toString('ascii')).toBe('ANGIAS3B');

    const dstS3 = createOpsTestS3Client();
    dstS3.objects.set('families/f1/doc/a.jpg', {
      body: Buffer.from('ANGIAE01-overwritten'),
      contentType: 'application/octet-stream',
    });
    dstS3.objects.set('exports/after-cutover.zip', {
      body: Buffer.from('new-export'),
      contentType: 'application/octet-stream',
    });

    const restored = await restoreS3BucketArchive(dstS3.client, 'angia-prod', Readable.from([archive]), {
      cleanExtra: true,
    });
    expect(restored).toEqual({ objectsRestored: 2, extraObjectsDeleted: 1 });
    expect([...dstS3.objects.keys()].sort()).toEqual(['families/f1/doc/a.jpg', 'families/f2/doc/empty.bin']);
    expect(dstS3.objects.get('families/f1/doc/a.jpg')).toEqual({
      body: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]),
      contentType: 'image/jpeg',
    });
    expect(dstS3.objects.get('families/f2/doc/empty.bin')).toEqual({
      body: new Uint8Array(0),
      contentType: 'application/octet-stream',
    });

    const corrupted = Buffer.from(archive);
    corrupted[corrupted.byteLength - 6]! ^= 0xff;
    await expect(
      restoreS3BucketArchive(createOpsTestS3Client().client, 'angia-prod', Readable.from([corrupted])),
    ).rejects.toThrow();
  });
});
