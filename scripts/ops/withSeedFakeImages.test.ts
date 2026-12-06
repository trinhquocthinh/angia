import { expect, it } from 'vitest';
import { withSeedFakeImages } from './withSeedFakeImages.js';
import type { SeedFakeObjectStorage } from './withSeedFakeImages.js';

it('xóa cả object có kết quả upload chưa rõ khi lỗi, tiếp tục dù một lần xóa thất bại', async () => {
  const deleted: string[] = [];
  const storage: SeedFakeObjectStorage = {
    put: async (key) => {
      if (key === 'failed') throw new Error('Lỗi tải ảnh');
    },
    delete: async (key) => {
      deleted.push(key);
      if (key === 'first') throw new Error('Lỗi xóa');
    },
  };
  await expect(
    withSeedFakeImages(storage, async (upload) => {
      await upload('first', Buffer.from('ảnh mẫu'));
      await upload('failed', Buffer.from('ảnh mẫu'));
    }),
  ).rejects.toThrow('Lỗi tải ảnh');
  expect(deleted).toEqual(['first', 'failed']);
});

it('giữ ảnh khi transaction commit, dọn ảnh khi callback báo lỗi', async () => {
  const deleted: string[] = [];
  const storage: SeedFakeObjectStorage = {
    put: async () => {},
    delete: async (key) => {
      deleted.push(key);
    },
  };
  await expect(
    withSeedFakeImages(storage, async (upload) => {
      await upload('committed', Buffer.from('ảnh mẫu'));
      return 42;
    }),
  ).resolves.toBe(42);
  expect(deleted).toEqual([]);
  await expect(
    withSeedFakeImages(storage, async (upload) => {
      await upload('rollback', Buffer.from('ảnh mẫu'));
      throw new Error('Lỗi transaction');
    }),
  ).rejects.toThrow('Lỗi transaction');
  expect(deleted).toEqual(['rollback']);
});

it('chuyển content-type được chỉ định tới storage', async () => {
  const uploaded: Array<{ key: string; contentType: string | undefined }> = [];
  const storage: SeedFakeObjectStorage = {
    put: async (key, _bytes, contentType) => {
      uploaded.push({ key, contentType });
    },
    delete: async () => {},
  };
  await withSeedFakeImages(storage, (upload) =>
    upload('encrypted', Buffer.from('ảnh mẫu'), 'application/octet-stream'),
  );
  expect(uploaded).toEqual([{ key: 'encrypted', contentType: 'application/octet-stream' }]);
});
