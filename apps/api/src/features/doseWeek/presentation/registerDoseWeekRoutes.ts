import type { OpenAPIHono } from '@hono/zod-openapi';
import { currentSession } from '@src/shared/auth/presentation/currentSession.js';
import { requireMain } from '@src/shared/auth/presentation/requireMain.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorJson, errorResponse } from '@src/shared/http/errorResponse.js';
import { getDoseWeek } from '../application/getDoseWeek.js';
import type { DoseWeekRepository } from '../application/ports.js';
import { familyDoseWeekRoute, selfDoseWeekRoute } from './doseWeekRouteDefinitions.js';

export function registerDoseWeekRoutes(
  app: OpenAPIHono<AppEnv>,
  repository: DoseWeekRepository,
  now: () => Date,
): void {
  for (const path of ['/api/family/dose-week', '/api/me/profile/dose-week']) {
    app.use(path, async (c, next) => {
      c.header('Cache-Control', 'no-store');
      if (!currentSession(c).family) return errorResponse(c, 'ERR_FORBIDDEN');
      await next();
    });
  }
  app.use('/api/family/dose-week', requireMain());
  app.openapi(familyDoseWeekRoute, async (c) => {
    const { account, family, role } = currentSession(c);
    const result = await getDoseWeek(
      repository,
      {
        familyId: family!.id,
        profileId: undefined,
        from: c.req.valid('query').from,
        actor: { accountId: account.id, isMain: role === 'main' },
      },
      now,
    );
    return result.ok ? c.json(result.value, 200) : c.json(...errorJson(result.code));
  });
  app.openapi(selfDoseWeekRoute, async (c) => {
    const { account, family, role } = currentSession(c);
    if (!account.healthProfileId) return c.json(...errorJson('ERR_NOT_FOUND'));
    const result = await getDoseWeek(
      repository,
      {
        familyId: family!.id,
        profileId: account.healthProfileId,
        from: c.req.valid('query').from,
        actor: { accountId: account.id, isMain: role === 'main' },
      },
      now,
    );
    return result.ok ? c.json(result.value, 200) : c.json(...errorJson(result.code));
  });
}
