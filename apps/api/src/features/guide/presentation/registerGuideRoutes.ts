import type { OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { currentSession } from '@src/shared/auth/presentation/currentSession.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import type { GuideDependencies } from '../application/ports.js';
import { completeOnboarding } from '../application/completeOnboarding.js';
import { postOnboardingCompletionRoute } from './guideRouteDefinitions.js';

export function registerGuideRoutes(app: OpenAPIHono<AppEnv>, deps: GuideDependencies): void {
  app.openapi(postOnboardingCompletionRoute, async (c) => {
    const session = currentSession(c);
    const result = await completeOnboarding({
      repository: deps.repository,
      accountId: session.account.id,
      familyId: session.family?.id ?? null,
      now: deps.now?.() ?? new Date(),
    });
    if (!result.ok) return c.json(...errorJson(result.code));
    return c.body(null, 204);
  });
}
