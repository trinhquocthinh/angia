import { asc, isNull } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accounts, families } from '@src/shared/db/schema/index.js';
import type { FamilyAdminRepository } from '../application/ports.js';

const memberAccountColumns = {
  id: accounts.id,
  displayName: accounts.displayName,
  isSystemAdmin: accounts.isSystemAdmin,
  familyId: accounts.familyId,
  role: accounts.familyRole,
};

// Chỉ trường của Family; trần AI riêng (SPEC-031) đọc qua route quản trị trần.
const familyColumns = { id: families.id, name: families.name, createdAt: families.createdAt };

// families/accounts không áp RLS (cấu trúc nhóm, không phải dữ liệu sức khỏe) nên chạy thẳng trên role app.
export function createFamilyAdminRepository(db: Database): FamilyAdminRepository {
  return {
    listFamilies: () =>
      db.select(familyColumns).from(families).orderBy(asc(families.createdAt), asc(families.id)),

    listAccounts: () =>
      db
        .select(memberAccountColumns)
        .from(accounts)
        .where(isNull(accounts.deletedAt))
        .orderBy(asc(accounts.createdAt), asc(accounts.id)),
  };
}
