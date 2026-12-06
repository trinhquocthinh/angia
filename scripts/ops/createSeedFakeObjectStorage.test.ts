import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createOpsS3Client, loadOpsS3Config } from '../../apps/api/src/ops/loadOpsConfig.js';
import { createSeedFakeObjectStorage } from './createSeedFakeObjectStorage.js';

vi.mock('../../apps/api/src/ops/loadOpsConfig.js', () => ({
  createOpsS3Client: vi.fn(),
  loadOpsS3Config: vi.fn(),
}));
beforeEach(() => vi.clearAllMocks());
describe('Adapter lưu ảnh seed dùng lại cấu hình S3 vận hành', () => {
  it('Chuyển nội dung, content-type và độ dài; chỉ đóng khi được gọi', async () => {
    const destroy = vi.fn();
    const send = vi.fn(async () => ({}));
    vi.mocked(loadOpsS3Config).mockReturnValue({ bucket: 'demo' } as never);
    vi.mocked(createOpsS3Client).mockReturnValue({ destroy, send } as never);
    const result = createSeedFakeObjectStorage({});
    const bytes = Buffer.from('ảnh mẫu');
    await result.storage.put('key', bytes, 'application/octet-stream');
    const first = send.mock.calls[0] as unknown as [PutObjectCommand, { abortSignal: AbortSignal }];
    expect(first[0]).toBeInstanceOf(PutObjectCommand);
    expect(first[0].input).toMatchObject({
      Bucket: 'demo',
      Key: 'key',
      Body: bytes,
      ContentType: 'application/octet-stream',
      ContentLength: bytes.length,
    });
    expect(first[1].abortSignal).toBeInstanceOf(AbortSignal);
    await result.storage.put('plain', bytes);
    expect((send.mock.calls[1] as unknown as [PutObjectCommand])[0].input.ContentType).toBe('image/jpeg');
    await result.storage.delete('key');
    const deletion = (send.mock.calls[2] as unknown as [DeleteObjectCommand])[0];
    expect(deletion).toBeInstanceOf(DeleteObjectCommand);
    expect(deletion.input).toMatchObject({ Bucket: 'demo', Key: 'key' });
    expect(destroy).not.toHaveBeenCalled();
    result.close();
    expect(destroy).toHaveBeenCalledOnce();
  });
});
