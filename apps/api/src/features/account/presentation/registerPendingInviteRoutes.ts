import { createRoute, type OpenAPIHono } from '@hono/zod-openapi';
import {
  errorResponseSchema,
  pendingInviteRequestSchema,
  pendingInviteResponseSchema,
} from '@angia/contracts';
import type { CookieSettings } from '@src/shared/auth/presentation/pendingLoginCookie.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorResponse } from '@src/shared/http/errorResponse.js';
import type { ClientIpResolver } from '@src/shared/rateLimit/application/ClientIpResolver.js';
import type { RateLimitDependencies } from '@src/shared/rateLimit/application/ports.js';
import { rateLimitPolicies } from '@src/shared/rateLimit/domain/rateLimitPolicies.js';
import { rateLimitByIp } from '@src/shared/rateLimit/presentation/rateLimitByIp.js';
import {
  clearPendingInviteCookie,
  readPendingInviteCookie,
  writePendingInviteCookie,
} from './pendingInviteCookies.js';

const PENDING_INVITE_PATH = '/api/auth/google/pending-invite';
const error = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorResponseSchema } },
});

const savePendingInviteRoute = createRoute({
  method: 'post',
  path: PENDING_INVITE_PATH,
  tags: ['auth'],
  summary: 'Lưu tạm lời mời vào cookie HttpOnly trước khi chuyển hướng sang Google OIDC (SPEC-060a)',
  request: {
    body: { required: true, content: { 'application/json': { schema: pendingInviteRequestSchema } } },
  },
  responses: {
    204: { description: 'Đã lưu cookie bảo toàn lời mời' },
    403: error('ERR_FORBIDDEN'),
    422: error('ERR_VALIDATION'),
    429: error('ERR_RATE_LIMITED'),
  },
});

const getPendingInviteRoute = createRoute({
  method: 'get',
  path: PENDING_INVITE_PATH,
  tags: ['auth'],
  summary: 'Đọc lại lời mời bảo toàn từ cookie sau khi quay về từ Google OIDC (SPEC-060a)',
  responses: {
    200: {
      description: 'Lời mời đang bảo toàn hoặc null',
      content: { 'application/json': { schema: pendingInviteResponseSchema } },
    },
  },
});

const deletePendingInviteRoute = createRoute({
  method: 'delete',
  path: PENDING_INVITE_PATH,
  tags: ['auth'],
  summary: 'Xóa cookie bảo toàn lời mời tường minh (SPEC-060a)',
  responses: {
    204: { description: 'Đã xóa cookie bảo toàn lời mời' },
    403: error('ERR_FORBIDDEN'),
  },
});

export function registerPendingInviteRoutes(
  app: OpenAPIHono<AppEnv>,
  deps: {
    appBaseUrl: string;
    cookies: CookieSettings;
    rateLimit: RateLimitDependencies;
    clientIp: ClientIpResolver;
    now: () => Date;
  },
): void {
  const origin = new URL(deps.appBaseUrl).origin;
  app.use(PENDING_INVITE_PATH, async (c, next) => {
    c.header('Cache-Control', 'no-store');
    if (c.req.method === 'POST' || c.req.method === 'DELETE') {
      if (c.req.header('Origin') !== origin) return errorResponse(c, 'ERR_FORBIDDEN');
    }
    if (c.req.method === 'POST') {
      const mediaType = c.req.header('Content-Type')?.split(';')[0]?.trim().toLowerCase();
      if (mediaType !== 'application/json') return errorResponse(c, 'ERR_FORBIDDEN');
    }
    await next();
  });
  app.use(PENDING_INVITE_PATH, async (c, next) => {
    if (c.req.method !== 'POST') return next();
    return rateLimitByIp(deps.rateLimit, rateLimitPolicies.register, deps.clientIp)(c, next);
  });
  app.openapi(savePendingInviteRoute, (c) => {
    const body = c.req.valid('json');
    writePendingInviteCookie(c, { kind: body.kind, token: body.token }, deps.cookies, deps.now);
    return c.body(null, 204);
  });
  app.openapi(getPendingInviteRoute, (c) =>
    c.json({ pending: readPendingInviteCookie(c, deps.cookies, deps.now) }, 200),
  );
  app.openapi(deletePendingInviteRoute, (c) => {
    clearPendingInviteCookie(c, deps.cookies);
    return c.body(null, 204);
  });
}
