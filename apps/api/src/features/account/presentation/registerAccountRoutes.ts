import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Logger } from 'pino';
import type { EmailPasswordResetDeps } from '@src/features/account/application/passwordResetPorts.js';
import type { LegalRepository } from '@src/features/legal/application/ports.js';
import type { OidcClient } from '@src/shared/auth/application/ports.js';
import type { CookieSettings } from '@src/shared/auth/presentation/pendingLoginCookie.js';
import { writeSessionCookie } from '@src/shared/auth/presentation/sessionCookie.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import { PasswordHashBusyError } from '@src/shared/identity/application/PasswordHashBusyError.js';
import type { ClientIpResolver } from '@src/shared/rateLimit/application/ClientIpResolver.js';
import type { RateLimitDependencies } from '@src/shared/rateLimit/application/ports.js';
import { rateLimitPolicies } from '@src/shared/rateLimit/domain/rateLimitPolicies.js';
import { rateLimitByIp } from '@src/shared/rateLimit/presentation/rateLimitByIp.js';
import type { GoogleIdentityStore } from '../application/googleAuthPorts.js';
import { loginLocalAccount } from '../application/loginLocalAccount.js';
import type {
  AccountEmailDeps,
  ChangeLocalPasswordDeps,
  EnrollLocalCredentialDeps,
  LoginLocalAccountDeps,
  RegisterLocalAccountDeps,
  ResetMemberPasswordDeps,
} from '../application/ports.js';
import { registerLocalAccount } from '../application/registerLocalAccount.js';
import type { RegistrationSecurity } from '@src/shared/registration/application/RegistrationSecurity.js';
import { RegistrationQuotaExceeded } from '@src/shared/registration/application/RegistrationQuotaExceeded.js';
import { registrationQuotaResponse } from '@src/shared/registration/presentation/registrationQuotaResponse.js';
import { registerRegistrationChallengeRoute } from './registerRegistrationChallengeRoute.js';
import { requireRegistrationProof } from '@src/shared/registration/application/requireRegistrationProof.js';
import { RegistrationProofRejected } from '@src/shared/registration/application/RegistrationProofRejected.js';
import { RegistrationQuotaUnavailable } from '@src/shared/registration/application/RegistrationQuotaUnavailable.js';
import { passwordLoginRoute, registerAccountRoute } from './registerAccountRouteDefinitions.js';
import { registerChangePasswordRoute } from './registerChangePasswordRoute.js';
import { registerEmailRoutes } from './registerEmailRoutes.js';
import { registerGoogleAuthRoutes } from './registerGoogleAuthRoutes.js';
import { clearPendingInviteCookie } from './pendingInviteCookies.js';
import { registerLocalCredentialRoute } from './registerLocalCredentialRoute.js';
import { registerPasswordResetRoutes } from './registerPasswordResetRoutes.js';
import { registerResetMemberPasswordRoute } from './registerResetMemberPasswordRoute.js';
import { requireTrustedJson } from './requireTrustedJson.js';

type AccountRouteDeps = RegisterLocalAccountDeps &
  LoginLocalAccountDeps &
  ChangeLocalPasswordDeps &
  ResetMemberPasswordDeps &
  EnrollLocalCredentialDeps &
  AccountEmailDeps &
  EmailPasswordResetDeps & {
    googleOidc?: OidcClient | null;
    registrationSecurity?: RegistrationSecurity;
    googleAccounts?: GoogleIdentityStore;
    legal?: Pick<LegalRepository, 'status'>;
    appBaseUrl: string;
    cookies: CookieSettings;
    rateLimit: RateLimitDependencies;
    clientIp: ClientIpResolver;
    logger: Pick<Logger, 'warn'>;
  };

export function registerAccountRoutes(app: OpenAPIHono<AppEnv>, deps: AccountRouteDeps): void {
  registerRegistrationChallengeRoute(app, deps);
  if (deps.legal) {
    registerGoogleAuthRoutes(app, {
      ...deps,
      googleOidc: deps.googleOidc ?? null,
      googleAccounts: deps.googleAccounts ?? {
        findOrLink: () => Promise.reject(new Error('Google auth chưa cấu hình trong ngữ cảnh này')),
        register: () => Promise.reject(new Error('Google auth chưa cấu hình trong ngữ cảnh này')),
      },
      legal: deps.legal,
    });
  }
  registerEmailRoutes(app, deps);
  registerPasswordResetRoutes(app, deps);
  registerPasswordLogin(app, deps);
  registerChangePasswordRoute(app, deps);
  registerResetMemberPasswordRoute(app, deps);
  registerLocalCredentialRoute(app, deps);
  registerLocalRegistration(app, deps);
}

function registerLocalRegistration(app: OpenAPIHono<AppEnv>, deps: AccountRouteDeps): void {
  requireTrustedJson(app, registerAccountRoute.path, deps.appBaseUrl);
  app.use(
    registerAccountRoute.path,
    rateLimitByIp(
      deps.rateLimit,
      rateLimitPolicies.register,
      deps.clientIp,
      deps.registrationSecurity?.blockCache,
    ),
  );
  app.openapi(registerAccountRoute, async (c) => {
    const security = deps.registrationSecurity;
    if (!security) return c.json(...errorJson('ERR_AUTH_UNAVAILABLE'));
    let result;
    try {
      result = await registerLocalAccount(deps, c.req.valid('json'), security.hashIp(deps.clientIp(c)), () =>
        requireRegistrationProof(security, c.req.valid('json').registrationProof),
      );
    } catch (error) {
      if (error instanceof RegistrationQuotaUnavailable) return c.json(...errorJson('ERR_AUTH_UNAVAILABLE'));
      if (error instanceof RegistrationProofRejected) return c.json(...errorJson(error.code));
      if (error instanceof RegistrationQuotaExceeded)
        return registrationQuotaResponse(c, error, deps.registrationSecurity, deps.clientIp(c));
      if (error instanceof PasswordHashBusyError) {
        c.header('Set-Cookie', undefined);
        return c.json(...errorJson('ERR_AUTH_UNAVAILABLE'));
      }
      throw error;
    }
    if (!result.ok) {
      return c.json(...errorJson(result.code, 'details' in result ? result.details : undefined));
    }
    const { account, session } = result.value;
    if (account.familyId !== null) clearPendingInviteCookie(c, deps.cookies);
    await writeSessionCookie(c, session, deps.cookies);
    return c.json(
      {
        account,
        session: {
          csrfToken: session.csrfToken,
          expiresAt: session.expiresAt.toISOString(),
        },
      },
      201,
    );
  });
}

function registerPasswordLogin(app: OpenAPIHono<AppEnv>, deps: AccountRouteDeps): void {
  requireTrustedJson(app, passwordLoginRoute.path, deps.appBaseUrl);
  app.openapi(passwordLoginRoute, async (c) => {
    const result = await loginLocalAccount(deps, { ...c.req.valid('json'), ip: deps.clientIp(c) });
    if (!result.ok) {
      if (result.code === 'ERR_RATE_LIMITED') {
        c.header('Retry-After', String(result.retryAfterSeconds));
      }
      if (result.code === 'ERR_AUTH_UNAVAILABLE') {
        deps.logger.warn({ reason: result.reason }, 'Đăng nhập local tạm gián đoạn');
      }
      c.header('Set-Cookie', undefined);
      return c.json(...errorJson(result.code));
    }
    const { session } = result;
    await writeSessionCookie(c, session, deps.cookies);
    return c.json(
      {
        session: {
          csrfToken: session.csrfToken,
          expiresAt: session.expiresAt.toISOString(),
          passwordChangeRequired: session.passwordChangeRequired,
          passwordResetBy: session.passwordResetBy,
        },
      },
      200,
    );
  });
}
