import { describe, expect, it, vi } from 'vitest';
import { createHousehold } from './createHousehold.js';

describe('Tạo nhà tự phục vụ', () => {
  it('TC-767: chuyển tài khoản và DTO tới port transaction', async () => {
    const result = { ok: true as const, family: { id: 'nhà', name: 'Nhà Lan', createdAt: new Date() } };
    const repository = { create: vi.fn().mockResolvedValue(result) };
    expect(await createHousehold(repository, 'tài khoản', { birthYear: 1985, name: 'Nhà Lan' })).toBe(result);
    expect(repository.create).toHaveBeenCalledWith('tài khoản', { birthYear: 1985, name: 'Nhà Lan' });
  });
  it('TC-768: giữ nguyên lỗi nghiệp vụ từ transaction', async () => {
    const result = { ok: false as const, code: 'ERR_ACCOUNT_ALREADY_IN_FAMILY' as const };
    expect(
      await createHousehold({ create: async () => result }, 'tài khoản', { birthYear: 1985, name: 'Nhà' }),
    ).toEqual(result);
  });
  it('TC-937: giữ nguyên ERR_FORBIDDEN khi Quản trị hệ thống gọi tạo nhà', async () => {
    const result = { ok: false as const, code: 'ERR_FORBIDDEN' as const };
    expect(
      await createHousehold({ create: async () => result }, 'admin', { birthYear: 1985, name: 'Nhà' }),
    ).toEqual(result);
  });
});

it.each([1899, 1985.5, 9999, NaN])(
  'TC-786: Tạo nhà kèm năm sinh không hợp lệ bị từ chối ERR_VALIDATION (%s)',
  async (birthYear) => {
    const repository = { create: vi.fn() };
    expect(await createHousehold(repository, 'tài khoản', { name: 'Nhà', birthYear })).toEqual({
      ok: false,
      code: 'ERR_VALIDATION',
    });
    expect(repository.create).not.toHaveBeenCalled();
  },
);
