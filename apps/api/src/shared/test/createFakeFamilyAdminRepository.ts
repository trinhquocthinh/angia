import type { Family, MemberAccount } from '@src/features/family/domain/Membership.js';
import type { FamilyAdminRepository } from '@src/features/family/application/ports.js';

interface FakeState {
  families: Family[];
  accounts: MemberAccount[];
}

// Repository trong bộ nhớ cho unit test use case đọc danh sách quản trị.
export function createFakeFamilyAdminRepository(seed: Partial<FakeState> = {}) {
  const state: FakeState = { families: [...(seed.families ?? [])], accounts: [...(seed.accounts ?? [])] };
  const repository: FamilyAdminRepository = {
    listFamilies: () => Promise.resolve([...state.families]),
    listAccounts: () => Promise.resolve([...state.accounts]),
  };
  return { repository, state };
}
