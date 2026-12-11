import type { OpenAPIHono } from '@hono/zod-openapi';
import { clearPendingInviteCookie } from '@src/features/account/presentation/pendingInviteCookies.js';
import type { CookieSettings } from '@src/shared/auth/presentation/pendingLoginCookie.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { currentSession } from '@src/shared/auth/presentation/currentSession.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import { createHousehold } from '../application/createHousehold.js';
import type { HouseholdRepository } from '../application/ports.js';
import { createHouseholdRoute } from './createHouseholdRouteDefinition.js';

// createApp đã áp dụng requireSession/CSRF, đổi mật khẩu và đồng ý pháp lý.
export function registerHouseholdRoutes(
  app: OpenAPIHono<AppEnv>,
  repository: HouseholdRepository,
  cookies?: CookieSettings,
): void {
  app.openapi(createHouseholdRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    const result = await createHousehold(repository, currentSession(c).account.id, c.req.valid('json'));
    if (!result.ok && result.code === 'ERR_VALIDATION') return c.json(errorJson(result.code)[0], 400);
    if (!result.ok) return c.json(...errorJson(result.code));
    if (cookies) clearPendingInviteCookie(c, cookies);
    return c.json({ ...result.family, createdAt: result.family.createdAt.toISOString() }, 201);
  });
}
