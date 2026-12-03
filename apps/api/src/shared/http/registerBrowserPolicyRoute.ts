import { browserPolicySchema } from '@angia/contracts';
import { createRoute, type OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from './AppEnv.js';

type BrowserPolicy = {
  readonly blockInspect: boolean;
  readonly gaMeasurementId: string | null;
};

const route = createRoute({
  method: 'get',
  path: '/api/browser-policy',
  tags: ['config'],
  summary: 'Cấu hình trình duyệt theo môi trường runtime (cờ Inspect và mã đo lường GA4)',
  responses: {
    200: {
      description: 'Cấu hình giao diện công khai, không chứa dữ liệu sức khỏe',
      content: { 'application/json': { schema: browserPolicySchema } },
    },
  },
});

export function registerBrowserPolicyRoute(app: OpenAPIHono<AppEnv>, policy: BrowserPolicy): void {
  app.openapi(route, (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json(policy, 200);
  });
}
