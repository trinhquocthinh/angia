import { OpenAPIHono } from '@hono/zod-openapi';
import { describe, expect, it } from 'vitest';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import type { SessionContext } from '@src/shared/auth/domain/SessionContext.js';
import { registerGuideRoutes } from './registerGuideRoutes.js';

function appWithFamily(family: SessionContext['family']) {
  const app = new OpenAPIHono<AppEnv>();
  app.use('*', async (c, next) => {
    c.set('session', {
      sessionId: 's1',
      csrfToken: 'csrf',
      authMethod: 'local',
      oidcAuthTime: null,
      passwordChangeRequired: false,
      expiresAt: new Date('2026-12-01'),
      account: { id: 'a1', displayName: 'An', isSystemAdmin: false, healthProfileId: null },
      family,
      role: family ? 'member' : null,
    });
    await next();
  });
  registerGuideRoutes(app, { repository: { completeOnboarding: async () => undefined } });
  return app;
}

describe('POST /api/me/onboarding-completion', () => {
  it('TC-865: trả 204 khi tài khoản đã có nhà', async () => {
    const response = await appWithFamily({ id: 'f1', name: 'Nhà An' }).request(
      '/api/me/onboarding-completion',
      { method: 'POST' },
    );
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
  });

  it('TC-865: trả 403 khi tài khoản chưa có nhà', async () => {
    const response = await appWithFamily(null).request('/api/me/onboarding-completion', { method: 'POST' });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_FORBIDDEN' } });
  });
});
