import { randomUUID } from 'node:crypto';
import { OpenAPIHono } from '@hono/zod-openapi';
import { describe, expect, it } from 'vitest';
import { doseWeekSchema } from '@angia/contracts';
import type { SessionContext } from '@src/shared/auth/domain/SessionContext.js';
import { requireSession } from '@src/shared/auth/presentation/requireSession.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorResponse } from '@src/shared/http/errorResponse.js';
import type { DoseWeekRepository } from '../application/ports.js';
import { registerDoseWeekRoutes } from './registerDoseWeekRoutes.js';

const profileId = randomUUID();
const otherId = randomUUID();
const accountId = randomUUID();
const familyId = randomUUID();
const paths = ['/api/family/dose-week', '/api/me/profile/dose-week'];
const now = () => new Date('2026-12-07T03:00:00Z');
function fixture(
  role: 'main' | 'member' = 'main',
  consentStatus: 'confirmed' | 'pending' = 'confirmed',
  linked: string | null = profileId,
) {
  const app = new OpenAPIHono<AppEnv>({
    defaultHook: (r, c) => (r.success ? undefined : errorResponse(c, 'ERR_VALIDATION')),
  });
  const session: SessionContext = {
    sessionId: randomUUID(),
    authMethod: 'local',
    oidcAuthTime: null,
    passwordChangeRequired: false,
    csrfToken: 'csrf',
    expiresAt: new Date('2026-12-08'),
    account: { id: accountId, displayName: 'Mẹ', isSystemAdmin: false, healthProfileId: linked },
    family: { id: familyId, name: 'Nhà' },
    role,
  };
  app.use('/api/*', async (c, next) => {
    c.set('session', session);
    await next();
  });
  app.use('/api/*', requireSession());
  const repository: DoseWeekRepository = {
    withFamily: async (_familyId, _selfId, work) =>
      work({
        profiles: async () =>
          [profileId, otherId].map((profileId) => ({
            profileId,
            displayName: 'Bà',
            birthYear: 1950,
            consentStatus,
          })),
        accounts: async () => [{ id: accountId, displayName: 'Mẹ', healthProfileId: profileId, role }],
        assignedAccountIds: async () => [accountId],
        reminders: async () => [
          {
            id: randomUUID(),
            date: '2026-12-07',
            slot: 'morning',
            scheduledAt: '2026-12-07T00:00:00.000Z',
            medications: [{ name: 'Canxi', strength: null, quantityPerDose: '1', doseUnit: 'viên' }],
            confirmation: null,
          },
        ],
        futureProfile: async (profileId, assignedAccountIds) => ({
          profileId,
          consentConfirmed: true,
          assignedAccountIds,
          slotTimes: {},
          courses: [],
        }),
      }),
  };
  registerDoseWeekRoutes(app, repository, now);
  return app;
}

describe('HTTP liều trong tuần không cần hạ tầng DB', () => {
  it('cả hai route kiểm tra query và đặt no-store', async () => {
    for (const path of paths) {
      const app = fixture();
      const invalid = await app.request(`${path}?from=2026-12-08`);
      expect(invalid.status).toBe(422);
      expect(await invalid.json()).toMatchObject({ error: { code: 'ERR_VALIDATION' } });
      const response = await app.request(path);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(doseWeekSchema.parse(await response.json()).days).toHaveLength(7);
    }
  });
  it('member không xem cả nhà; tự xem luôn lọc theo hồ sơ phiên và có quyền xác nhận hôm nay', async () => {
    const app = fixture('member');
    expect((await app.request(paths[0]!)).status).toBe(403);
    const response = await app.request(`${paths[1]}?profileId=${otherId}&familyId=${randomUUID()}`);
    const week = doseWeekSchema.parse(await response.json());
    expect(week.days[0]?.profiles.map((p) => p.profileId)).toEqual([profileId]);
    expect(week.days[0]?.profiles[0]?.slots[0]).toMatchObject({ canConfirm: true, canUndo: false });
  });
  it('tự xem không đồng thuận trả 409; chưa liên kết trả 404', async () => {
    expect((await fixture('member', 'pending').request(paths[1]!)).status).toBe(409);
    expect((await fixture('member', 'confirmed', null).request(paths[1]!)).status).toBe(404);
  });
});
