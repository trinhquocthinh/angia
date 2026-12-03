import { errorResponseSchema, registrationProofChallengeSchema } from '@angia/contracts';
import { createRoute, type OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import type { ClientIpResolver } from '@src/shared/rateLimit/application/ClientIpResolver.js';
import type { RateLimitDependencies } from '@src/shared/rateLimit/application/ports.js';
import { rateLimitPolicies } from '@src/shared/rateLimit/domain/rateLimitPolicies.js';
import { rateLimitByIp } from '@src/shared/rateLimit/presentation/rateLimitByIp.js';
import type { RegistrationSecurity } from '@src/shared/registration/application/RegistrationSecurity.js';

const error = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorResponseSchema } },
});
const route = createRoute({
  method: 'get',
  path: '/api/auth/register-challenge',
  tags: ['auth'],
  summary: 'Cấp PoW SHA-256 dùng một lần, hết hạn 120 giây',
  responses: {
    200: {
      description: 'Challenge ký HMAC, purpose register',
      content: { 'application/json': { schema: registrationProofChallengeSchema } },
    },
    429: error('ERR_RATE_LIMITED: quá 10 yêu cầu/5 phút/IP'),
    503: error('ERR_AUTH_UNAVAILABLE: kho rate limit hoặc proof chưa sẵn sàng'),
  },
});

export function registerRegistrationChallengeRoute(
  app: OpenAPIHono<AppEnv>,
  deps: {
    registrationSecurity?: RegistrationSecurity;
    rateLimit: RateLimitDependencies;
    clientIp: ClientIpResolver;
  },
): void {
  app.use(route.path, async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  });
  app.use(
    route.path,
    rateLimitByIp(
      deps.rateLimit,
      rateLimitPolicies.register_challenge,
      deps.clientIp,
      deps.registrationSecurity?.blockCache,
    ),
  );
  app.openapi(route, async (c) => {
    c.header('Cache-Control', 'no-store');
    if (!deps.registrationSecurity) return c.json(...errorJson('ERR_AUTH_UNAVAILABLE'));
    try {
      return c.json(await deps.registrationSecurity.proof.issue(), 200);
    } catch {
      return c.json(...errorJson('ERR_AUTH_UNAVAILABLE'));
    }
  });
}
