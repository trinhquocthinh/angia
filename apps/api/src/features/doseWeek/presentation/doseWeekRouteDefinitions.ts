import { createRoute } from '@hono/zod-openapi';
import { doseWeekQuerySchema, doseWeekSchema, errorResponseSchema } from '@angia/contracts';

const error = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorResponseSchema } },
});
const responses = {
  200: {
    description: 'Liều trong 7 ngày từ Thứ 2 đến Chủ nhật',
    content: { 'application/json': { schema: doseWeekSchema } },
  },
  401: error('ERR_UNAUTHENTICATED'),
  403: error('ERR_FORBIDDEN'),
  404: error('ERR_NOT_FOUND'),
  409: error('ERR_CONSENT_REQUIRED'),
  422: error('ERR_VALIDATION'),
};
export const familyDoseWeekRoute = createRoute({
  method: 'get',
  path: '/api/family/dose-week',
  tags: ['reminders'],
  summary: 'Liều trong tuần của cả nhà (SPEC-089)',
  request: { query: doseWeekQuerySchema },
  responses,
});
export const selfDoseWeekRoute = createRoute({
  method: 'get',
  path: '/api/me/profile/dose-week',
  tags: ['self-profile'],
  summary: 'Liều trong tuần của chính hồ sơ liên kết (SPEC-089)',
  request: { query: doseWeekQuerySchema },
  responses,
});
