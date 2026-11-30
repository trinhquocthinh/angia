import { describe, expect, it } from 'vitest';
import { createFakeFamilyAdminRepository } from '@src/shared/test/createFakeFamilyAdminRepository.js';
import { listAccounts } from './listAccounts.js';
import { listFamilies } from './listFamilies.js';

describe('listFamilies / listAccounts', () => {
  it('liệt kê các nhóm gia đình hiện có theo thứ tự kho trả về', async () => {
    const family = { id: 'f1', name: 'Nhà Thịnh', createdAt: new Date(0) };
    const { repository } = createFakeFamilyAdminRepository({ families: [family] });
    expect(await listFamilies(repository)).toEqual([family]);
    expect(await listAccounts(repository)).toEqual([]);
  });

  it('danh sách tài khoản gồm cả tài khoản chờ gán nhóm', async () => {
    const waiting = { id: 'w', displayName: 'W', isSystemAdmin: false, familyId: null, role: null };
    const { repository } = createFakeFamilyAdminRepository({ accounts: [waiting] });
    expect(await listAccounts(repository)).toEqual([waiting]);
  });
});
