import { setDoseSlotsRequestSchema } from '@angia/contracts';
import type { OpenAPIHono } from '@hono/zod-openapi';
import { currentSession } from '@src/shared/auth/presentation/currentSession.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import { getSelfDoseSlots } from '../application/getSelfDoseSlots.js';
import type { DoseSlotRepository } from '../application/ports.js';
import { setDoseSlots } from '../application/setDoseSlots.js';
import { getSelfDoseSlotsRoute, setSelfDoseSlotsRoute } from './doseSlotRouteDefinitions.js';

// SPEC-025 / BR-005 ngoại lệ 4: tài khoản liên kết đọc/chỉnh khung giờ hồ sơ của chính mình;
// không nhận profileId từ URL/body (cố truyền profileId khác trả 404 theo quy ước self_write).
export function registerSelfDoseSlotRoutes(app: OpenAPIHono<AppEnv>, repository: DoseSlotRepository): void {
  app.openapi(getSelfDoseSlotsRoute, async (c) => {
    c.header('Cache-Control', 'no-store');
    const session = currentSession(c);
    if (!session.family) return c.json(...errorJson('ERR_FORBIDDEN'));
    const profileId = session.account.healthProfileId;
    if (!profileId) return c.json(...errorJson('ERR_NOT_FOUND'));
    const result = await getSelfDoseSlots(repository, session.family.id, profileId);
    return result.ok ? c.json(result.value, 200) : c.json(...errorJson(result.code));
  });

  app.openAPIRegistry.registerPath(setSelfDoseSlotsRoute);
  app.put('/api/me/profile/dose-slots', async (c) => {
    c.header('Cache-Control', 'no-store');
    const session = currentSession(c);
    if (!session.family) return c.json(...errorJson('ERR_FORBIDDEN'));
    const profileId = session.account.healthProfileId;
    if (!profileId) return c.json(...errorJson('ERR_NOT_FOUND'));
    const raw: unknown = await c.req.json<unknown>().catch(() => undefined);
    if (raw !== null && typeof raw === 'object' && 'profileId' in raw && raw.profileId !== profileId) {
      return c.json(...errorJson('ERR_NOT_FOUND'));
    }
    const parsed = setDoseSlotsRequestSchema.safeParse(raw);
    if (!parsed.success) return c.json(...errorJson('ERR_VALIDATION'));
    const result = await setDoseSlots(repository, {
      familyId: session.family.id,
      profileId,
      slots: parsed.data.slots,
    });
    return result.ok ? c.json(result.value, 200) : c.json(...errorJson(result.code));
  });
}
