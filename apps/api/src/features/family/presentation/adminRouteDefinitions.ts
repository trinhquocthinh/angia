import { createRoute, z } from '@hono/zod-openapi';
import { accountSchema, errorResponseSchema, familySchema } from '@angia/contracts';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });

const error = (description: string) => ({ description, content: json(errorResponseSchema) });

// Mọi route /api/admin/* qua requireSession (401, CSRF) rồi requireAdmin (BR-006).
const guardErrors = {
  401: error('ERR_UNAUTHENTICATED'),
  403: error('ERR_FORBIDDEN: không phải Quản trị hệ thống hoặc thiếu/sai X-CSRF-Token'),
};

export const listFamiliesRoute = createRoute({
  method: 'get',
  path: '/api/admin/families',
  tags: ['admin'],
  summary: 'Danh sách nhóm gia đình',
  responses: {
    200: { description: 'Mọi nhóm, cũ nhất trước', content: json(z.array(familySchema)) },
    ...guardErrors,
  },
});

export const listAccountsRoute = createRoute({
  method: 'get',
  path: '/api/admin/accounts',
  tags: ['admin'],
  summary: 'Danh sách tài khoản kèm nhóm và vai trò, gồm tài khoản chờ gán nhóm',
  responses: {
    200: { description: 'Mọi tài khoản, cũ nhất trước', content: json(z.array(accountSchema)) },
    ...guardErrors,
  },
});
