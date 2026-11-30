import type { Family, MemberAccount } from '../domain/Membership.js';

export interface FamilyAdminRepository {
  listFamilies(): Promise<Family[]>;
  listAccounts(): Promise<MemberAccount[]>;
}
