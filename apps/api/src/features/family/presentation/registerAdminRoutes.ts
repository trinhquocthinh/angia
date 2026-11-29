import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Account, Family as FamilyResponse } from '@angia/contracts';
import { requireAdmin } from '@src/shared/auth/presentation/requireAdmin.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { listAccounts } from '../application/listAccounts.js';
import { listFamilies } from '../application/listFamilies.js';
import type { FamilyAdminRepository } from '../application/ports.js';
import type { Family, MemberAccount } from '../domain/Membership.js';
import { listAccountsRoute, listFamiliesRoute } from './adminRouteDefinitions.js';

const toFamilyResponse = (family: Family): FamilyResponse => ({
  ...family,
  createdAt: family.createdAt.toISOString(),
});

const toAccountResponse = (account: MemberAccount): Account => ({ ...account });

// Quản trị hệ thống chỉ đọc danh sách cấu trúc nhóm/tài khoản, không đọc dữ liệu sức khỏe (BR-003, BR-006).
export function registerAdminRoutes(app: OpenAPIHono<AppEnv>, repository: FamilyAdminRepository): void {
  app.use('/api/admin/*', requireAdmin());

  app.openapi(listFamiliesRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json((await listFamilies(repository)).map(toFamilyResponse), 200);
  });

  app.openapi(listAccountsRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json((await listAccounts(repository)).map(toAccountResponse), 200);
  });
}
