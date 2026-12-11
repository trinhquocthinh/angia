import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Logger } from 'pino';
import type { LegalRepository } from '@src/features/legal/application/ports.js';
import type { OidcClient } from '@src/shared/auth/application/ports.js';
import type { CookieSettings } from '@src/shared/auth/presentation/pendingLoginCookie.js';
import { writeSessionCookie } from '@src/shared/auth/presentation/sessionCookie.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import type { ClientIpResolver } from '@src/shared/rateLimit/application/ClientIpResolver.js';
import type { RateLimitDependencies } from '@src/shared/rateLimit/application/ports.js';
import { rateLimitPolicies } from '@src/shared/rateLimit/domain/rateLimitPolicies.js';
import { rateLimitByIp } from '@src/shared/rateLimit/presentation/rateLimitByIp.js';
import { authenticateGoogleCallback } from '../application/authenticateGoogleCallback.js';
import { completeGoogleSignup } from '../application/completeGoogleSignup.js';
import type { RegistrationSecurity } from '@src/shared/registration/application/RegistrationSecurity.js';
import { RegistrationQuotaExceeded } from '@src/shared/registration/application/RegistrationQuotaExceeded.js';
import { RegistrationQuotaUnavailable } from '@src/shared/registration/application/RegistrationQuotaUnavailable.js';
import { registrationQuotaResponse } from '@src/shared/registration/presentation/registrationQuotaResponse.js';
import type { CompleteGoogleSignupDeps, GoogleIdentityStore } from '../application/googleAuthPorts.js';
import {
  googleCallbackRoute,
  googleCompleteRoute,
  googleLoginRoute,
  googlePendingRoute,
} from './googleAuthRouteDefinitions.js';
import {
  clearPendingGoogleSignup,
  readPendingGoogleSignup,
  takePendingGoogleOidc,
  writePendingGoogleOidc,
  writePendingGoogleSignup,
} from './pendingGoogleCookies.js';
import { clearPendingInviteCookie } from './pendingInviteCookies.js';
import { registerPendingInviteRoutes } from './registerPendingInviteRoutes.js';
import { requireTrustedJson } from './requireTrustedJson.js';

export type GoogleAuthRouteDeps = Omit<CompleteGoogleSignupDeps, 'googleAccounts'> & {
  googleOidc: OidcClient | null;
  registrationSecurity?: RegistrationSecurity;
  googleAccounts: GoogleIdentityStore;
  legal: Pick<LegalRepository, 'status'>;
  appBaseUrl: string;
  cookies: CookieSettings;
  rateLimit: RateLimitDependencies;
  clientIp: ClientIpResolver;
  logger: Pick<Logger, 'warn'>;
};

const LOGIN_FAILED_LOCATION = '/login?error=auth';
const LOGIN_LOCKED_LOCATION = '/login?error=locked';

export function registerGoogleAuthRoutes(app: OpenAPIHono<AppEnv>, deps: GoogleAuthRouteDeps): void {
  registerPendingInviteRoutes(app, deps);
  registerGoogleLoginRoute(app, deps);
  registerGoogleCallbackRoute(app, deps);
  registerGoogleSignupRoutes(app, deps);
}

function registerGoogleLoginRoute(app: OpenAPIHono<AppEnv>, deps: GoogleAuthRouteDeps): void {
  app.openapi(googleLoginRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    if (!deps.googleOidc) {
      deps.logger.warn('Chưa cấu hình Google OIDC');
      return c.redirect(LOGIN_FAILED_LOCATION, 302);
    }
    try {
      const request = await deps.googleOidc.createAuthorizationRequest();
      await writePendingGoogleOidc(c, request.pending, deps.cookies, deps.now);
      return c.redirect(request.url.toString(), 302);
    } catch (error) {
      deps.logger.warn(
        { reason: error instanceof Error ? error.message : 'unknown' },
        'Không tạo được yêu cầu đăng nhập Google',
      );
      return c.redirect(LOGIN_FAILED_LOCATION, 302);
    }
  });
}

function registerGoogleCallbackRoute(app: OpenAPIHono<AppEnv>, deps: GoogleAuthRouteDeps): void {
  app.openapi(googleCallbackRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    const pending = await takePendingGoogleOidc(c, deps.cookies, deps.now);
    if (!pending || !deps.googleOidc) {
      clearPendingInviteCookie(c, deps.cookies);
      deps.logger.warn('Callback Google thiếu cookie PKCE hoặc chưa cấu hình');
      return c.redirect(LOGIN_FAILED_LOCATION, 302);
    }
    try {
      const outcome = await authenticateGoogleCallback(
        {
          googleOidc: deps.googleOidc,
          googleAccounts: deps.googleAccounts,
          sessions: deps.sessions,
          generateToken: deps.generateToken,
          now: deps.now,
        },
        new URL(c.req.url).searchParams,
        pending,
      );
      if (outcome.kind === 'locked') {
        clearPendingInviteCookie(c, deps.cookies);
        return c.redirect(LOGIN_LOCKED_LOCATION, 302);
      }
      if (outcome.kind === 'failed') {
        clearPendingInviteCookie(c, deps.cookies);
        deps.logger.warn({ reason: outcome.reason }, 'Đăng nhập Google thất bại');
        return c.redirect(LOGIN_FAILED_LOCATION, 302);
      }
      if (outcome.kind === 'needs_signup') {
        await writePendingGoogleSignup(c, outcome.signup, deps.cookies, deps.now);
        return c.redirect('/register/google', 302);
      }
      clearPendingGoogleSignup(c, deps.cookies);
      const status = await deps.legal.status(outcome.accountId);
      await writeSessionCookie(c, outcome.session, deps.cookies);
      return c.redirect(status.missingDocuments || !status.accepted ? '/account/legal-update' : '/', 302);
    } catch (error) {
      clearPendingInviteCookie(c, deps.cookies);
      deps.logger.warn(
        { reason: error instanceof Error ? error.message : 'unknown' },
        'Đăng nhập Google thất bại',
      );
      return c.redirect(LOGIN_FAILED_LOCATION, 302);
    }
  });
}

function registerGoogleSignupRoutes(app: OpenAPIHono<AppEnv>, deps: GoogleAuthRouteDeps): void {
  app.openapi(googlePendingRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    const pending = await readPendingGoogleSignup(c, deps.cookies, deps.now);
    if (!pending) return c.json(...errorJson('ERR_UNAUTHENTICATED'));
    return c.json({ email: pending.email, displayName: pending.displayName }, 200);
  });

  requireTrustedJson(app, googleCompleteRoute.path, deps.appBaseUrl);
  app.use(
    googleCompleteRoute.path,
    rateLimitByIp(
      deps.rateLimit,
      rateLimitPolicies.register,
      deps.clientIp,
      deps.registrationSecurity?.blockCache,
    ),
  );
  app.openapi(googleCompleteRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    const pending = await readPendingGoogleSignup(c, deps.cookies, deps.now);
    if (!pending) return c.json(...errorJson('ERR_UNAUTHENTICATED'));
    let result;
    const security = deps.registrationSecurity;
    if (!security) return c.json(...errorJson('ERR_AUTH_UNAVAILABLE'));
    try {
      result = await completeGoogleSignup(
        deps,
        pending,
        c.req.valid('json'),
        security.hashIp(deps.clientIp(c)),
      );
    } catch (error) {
      if (error instanceof RegistrationQuotaUnavailable) return c.json(...errorJson('ERR_AUTH_UNAVAILABLE'));
      if (error instanceof RegistrationQuotaExceeded)
        return registrationQuotaResponse(c, error, deps.registrationSecurity, deps.clientIp(c));
      throw error;
    }
    if (!result.ok) {
      return c.json(...errorJson(result.code, 'details' in result ? result.details : undefined));
    }
    clearPendingGoogleSignup(c, deps.cookies);
    if (result.value.account.familyId !== null) clearPendingInviteCookie(c, deps.cookies);
    await writeSessionCookie(c, result.value.session, deps.cookies);
    return c.json(
      {
        account: result.value.account,
        session: {
          csrfToken: result.value.session.csrfToken,
          expiresAt: result.value.session.expiresAt.toISOString(),
        },
      },
      201,
    );
  });
}
