import { createSecretKey } from 'node:crypto';
import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_EXPORT_DEK_VERSION,
  EncryptionKeyUnavailableError,
  buildAngiae01ExportAadPrefix,
  encryptBytesToAngiae01,
  generateExportDek,
  loadHealthMasterKeys,
  wrapExportDek,
} from '@angia/crypto';
import { describe, expect, it, vi } from 'vitest';
import { requestDataExport } from './requestDataExport.js';
import { getDataExport } from './getDataExport.js';
import { openDataExport } from './openDataExport.js';
import type {
  DataExportDependencies,
  DataExportRepository,
  OpenableExportRecord,
  RequestExportInput,
} from './ports.js';

type ExportRequestSession = Parameters<Parameters<DataExportRepository['withRequest']>[1]>[0];

const id = '00000000-0000-4000-8000-000000000001';
const now = new Date('2026-11-22T12:00:00Z');
const input: RequestExportInput = { accountId: id, familyId: null, role: null, profileId: null };
const K1 = `k1:${Buffer.alloc(32, 0x11).toString('base64')}`;
const K2 = `k2:${Buffer.alloc(32, 0x22).toString('base64')}`;
const plainZip = new Uint8Array([80, 75, 3, 4, 9, 10]);

function fixture(count = 0) {
  const masterKeys = loadHealthMasterKeys({ masterKeysEnv: K1 });
  const dek = generateExportDek();
  const wrapped = wrapExportDek(masterKeys, { exportId: id, dek });
  const encrypted = encryptBytesToAngiae01(
    {
      dekVersion: ANGIAE01_EXPORT_DEK_VERSION,
      key: createSecretKey(dek),
      aadPrefixBytes: buildAngiae01ExportAadPrefix(id, `exports/${id}.zip`),
    },
    plainZip,
  );
  const session: ExportRequestSession = {
    rateLimit: {
      now: () => now.getTime(),
      keyHasher: (kind, key) => `${kind}:${String(key)}`,
      store: { read: vi.fn(async () => count), increment: vi.fn(async () => count + 1) },
    },
    profileAllowed: vi.fn(async () => true),
    enqueue: vi.fn(async () => id),
  };
  const record: OpenableExportRecord = {
    id,
    status: 'ready',
    objectKey: `exports/${id}.zip`,
    expiresAt: new Date(now.getTime() + 1),
    createdAt: now,
    kekId: wrapped.kekId,
    wrappedKey: wrapped.wrappedKey,
  };
  const deps: DataExportDependencies = {
    repository: {
      withRequest: async (_, work) => work(session),
      find: vi.fn(async () => record),
      findForOpen: vi.fn(async () => record),
    },
    now: () => now,
    masterKeys,
    reader: {
      get: vi.fn(async () => ({
        body: new Blob([encrypted]).stream(),
        contentType: ANGIAE01_CONTENT_TYPE,
        contentLength: encrypted.byteLength,
      })),
    },
  };
  return { deps, session, record };
}

describe('SPEC-072 & SPEC-086 tải dữ liệu', () => {
  it('TC-823 cho phép self không có nhà và chỉ ghi lượt khi đã xếp việc', async () => {
    const { deps, session } = fixture();
    expect(await requestDataExport(deps.repository, input)).toEqual({ ok: true, exportId: id });
    expect(session.rateLimit.store.increment).toHaveBeenCalledOnce();
  });
  it('TC-826 lần thứ tư bị chặn trước khi kiểm hồ sơ', async () => {
    const { deps, session } = fixture(3);
    expect(await requestDataExport(deps.repository, { ...input, profileId: id })).toMatchObject({
      ok: false,
      code: 'ERR_RATE_LIMITED',
      retryAfterSeconds: 43200,
    });
    expect(session.profileAllowed).not.toHaveBeenCalled();
    expect(session.rateLimit.store.increment).not.toHaveBeenCalled();
  });
  it.each(['member', null] as const)('TC-826 vai trò %s không được xuất profileId', async (role) => {
    const { deps, session } = fixture();
    expect(await requestDataExport(deps.repository, { ...input, familyId: id, role, profileId: id })).toEqual(
      { ok: false, code: 'ERR_NOT_FOUND' },
    );
    expect(session.rateLimit.store.increment).not.toHaveBeenCalled();
  });
  it('TC-826 chủ hộ chỉ xuất được hồ sơ hợp lệ và 404 không tốn lượt', async () => {
    const { deps, session } = fixture();
    const scoped = { ...input, familyId: id, role: 'main' as const, profileId: id };
    vi.mocked(session.profileAllowed).mockResolvedValueOnce(false);
    expect(await requestDataExport(deps.repository, scoped)).toEqual({ ok: false, code: 'ERR_NOT_FOUND' });
    expect(session.rateLimit.store.increment).not.toHaveBeenCalled();
    expect(await requestDataExport(deps.repository, scoped)).toEqual({ ok: true, exportId: id });
  });
  it('TC-825 sẵn sàng còn hạn trả trạng thái; đúng thời điểm hết hạn trả null', async () => {
    const { deps, record } = fixture();
    expect(await getDataExport(deps, id, id)).toEqual(record);
    record.expiresAt = now;
    expect(await getDataExport(deps, id, id)).toBeNull();
  });
  it.each(['pending', 'failed'] as const)(
    'TC-825 trạng thái %s không có hạn vẫn đọc được',
    async (status) => {
      const { deps, record } = fixture();
      record.status = status;
      record.expiresAt = null;
      expect(await getDataExport(deps, id, id)).toEqual(record);
      expect(await openDataExport(deps, id, id)).toBeNull();
    },
  );
  it('TC-826 & TC-949 tên tệp theo giờ Việt Nam, giải mã stream đúng byte gốc và contentLength', async () => {
    const { deps, record } = fixture();
    const createdAt = new Date('2026-11-21T18:30:00Z');
    deps.repository.findForOpen = async () => ({ ...record, createdAt });
    const result = await openDataExport(deps, id, id);
    expect(result?.filename).toBe('angia-du-lieu-20261122.zip');
    expect(result?.contentLength).toBe(plainZip.byteLength);
    expect(new Uint8Array(await new Response(result!.body).arrayBuffer())).toEqual(plainZip);
  });
  it('TC-949 & TC-955 thiếu KEK tương ứng ném EncryptionKeyUnavailableError; xoay k2,k1 vẫn giải mã được', async () => {
    const { deps } = fixture();
    deps.masterKeys = loadHealthMasterKeys({ masterKeysEnv: K2 });
    await expect(openDataExport(deps, id, id)).rejects.toThrow(EncryptionKeyUnavailableError);
    deps.masterKeys = loadHealthMasterKeys({ masterKeysEnv: `${K2},${K1}` });
    const rotated = await openDataExport(deps, id, id);
    expect(new Uint8Array(await new Response(rotated!.body).arrayBuffer())).toEqual(plainZip);
  });
  it('TC-955 hồ sơ/nhà không còn hiệu lực (findForOpen trả null) → trả null và không đọc S3', async () => {
    const { deps } = fixture();
    vi.mocked(deps.repository.findForOpen).mockResolvedValueOnce(null);
    expect(await openDataExport(deps, id, id)).toBeNull();
    expect(deps.reader.get).not.toHaveBeenCalled();
  });
  it('TC-826 không mở object có key sai hoặc đã mất', async () => {
    const { deps, record } = fixture();
    record.objectKey = 'exports/other.zip';
    expect(await openDataExport(deps, id, id)).toBeNull();
    expect(deps.reader.get).not.toHaveBeenCalled();
    record.objectKey = `exports/${id}.zip`;
    vi.mocked(deps.reader.get).mockResolvedValue(null);
    expect(await openDataExport(deps, id, id)).toBeNull();
  });
});
