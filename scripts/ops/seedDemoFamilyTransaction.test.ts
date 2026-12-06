import type pg from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHealthMasterKeys } from '@angia/crypto';
import { loadFamilyEnvelope } from '../../apps/api/src/ops/keyAdminSession.js';
import type { Database } from '../../apps/api/src/shared/db/createDatabase.js';
import { seedDemoFamily } from './seedDemoFamily.js';
import { seedDemoFamilyTransaction } from './seedDemoFamilyTransaction.js';
import { seedDemoTestFixture } from './seedDemoTestFixture.js';

vi.mock('../../apps/api/src/ops/keyAdminSession.js', () => ({ loadFamilyEnvelope: vi.fn() }));
vi.mock('./seedDemoFamily.js', () => ({ seedDemoFamily: vi.fn() }));
const masterKeys = loadHealthMasterKeys({ masterKeysEnv: `test:${Buffer.alloc(32, 4).toString('base64')}` });

function fixture({ seeded = false, ownerChanged = false, commitFails = false } = {}) {
  const f = seedDemoTestFixture();
  const events: string[] = [];
  const tx = {
    execute: vi.fn(async () => {
      events.push('execute');
    }),
    select: () => ({
      from: () => ({
        where: () => ({
          for: async () => {
            events.push('lock');
            return ownerChanged ? [] : [{ id: f.familyId }];
          },
          limit: async () => {
            events.push('marker');
            return seeded ? [{ id: 'seeded' }] : [];
          },
        }),
      }),
    }),
  };
  const db = {
    transaction: async (work: (arg: unknown) => Promise<unknown>) => {
      events.push('begin');
      try {
        const result = await work(tx);
        if (commitFails) throw new Error('Lỗi commit mô phỏng');
        events.push('commit');
        return result;
      } catch (error) {
        events.push('rollback');
        throw error;
      }
    },
  } as unknown as Database;
  const objects = new Map<string, Buffer>();
  const storage = {
    put: vi.fn(async (key: string, bytes: Buffer) => {
      objects.set(key, bytes);
    }),
    delete: vi.fn(async (key: string) => {
      objects.delete(key);
    }),
  };
  vi.mocked(loadFamilyEnvelope).mockResolvedValue(f.envelope);
  vi.mocked(seedDemoFamily).mockImplementation(async ({ upload }) => {
    events.push('seed');
    await upload('image-1', Buffer.from('ảnh 1'));
    await upload('image-2', Buffer.from('ảnh 2'));
    return { counts: { source_documents: 2 }, images: 2 };
  });
  const run = () =>
    seedDemoFamilyTransaction(
      {} as pg.Client,
      db,
      { familyId: f.familyId, ownerAccountId: f.ownerId },
      { masterKeys, weeks: 4, now: new Date('2026-12-06') },
      storage,
    );
  return { ...f, events, storage, objects, run };
}

beforeEach(() => vi.clearAllMocks());
describe('Transaction demo theo gia đình và dọn ảnh', () => {
  it('Khóa trước kiểm dấu, tải khóa trong phạm vi gia đình và commit toàn bộ', async () => {
    const f = fixture();
    await expect(f.run()).resolves.toMatchObject({ skipped: false, images: 2 });
    expect(f.events).toEqual(['begin', 'execute', 'lock', 'marker', 'seed', 'execute', 'commit']);
    expect(loadFamilyEnvelope).toHaveBeenCalledWith(expect.anything(), masterKeys, f.familyId);
    expect(f.objects.size).toBe(2);
    expect(f.storage.delete).not.toHaveBeenCalled();
  });
  it('Bỏ qua khi đã có extraction seed-demo và không tải khóa/ảnh', async () => {
    const f = fixture({ seeded: true });
    await expect(f.run()).resolves.toMatchObject({ skipped: true, images: 0, counts: {} });
    expect(loadFamilyEnvelope).not.toHaveBeenCalled();
    expect(seedDemoFamily).not.toHaveBeenCalled();
    expect(f.objects.size).toBe(0);
  });
  it('Dọn ảnh cả khi commit thất bại sau khi hàm seed đã hoàn tất', async () => {
    const f = fixture({ commitFails: true });
    await expect(f.run()).rejects.toThrow('Lỗi commit');
    expect(f.events.at(-1)).toBe('rollback');
    expect(f.objects.size).toBe(0);
    expect(f.storage.delete).toHaveBeenCalledTimes(2);
  });
  it('Dọn cả object có PUT báo lỗi sau khi đã nhận dữ liệu', async () => {
    const f = fixture();
    f.storage.put.mockImplementation(async (key, bytes) => {
      f.objects.set(key, bytes);
      throw new Error('Lỗi PUT');
    });
    await expect(f.run()).rejects.toThrow('Lỗi PUT');
    expect(f.objects.size).toBe(0);
    expect(f.events.at(-1)).toBe('rollback');
  });
  it('Từ chối khi quyền chủ hộ thay đổi và thiếu khóa không ghi dữ liệu', async () => {
    const f = fixture({ ownerChanged: true });
    await expect(f.run()).rejects.toThrow('Chủ hộ đã thay đổi');
    expect(seedDemoFamily).not.toHaveBeenCalled();
    const missing = fixture();
    vi.mocked(loadFamilyEnvelope).mockRejectedValueOnce(new Error('Thiếu khóa'));
    await expect(missing.run()).rejects.toThrow('Thiếu khóa');
    expect(seedDemoFamily).not.toHaveBeenCalled();
    expect(missing.objects.size).toBe(0);
  });
});
