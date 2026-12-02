import { browserPolicySchema } from '@angia/contracts';
import { createRoute, type OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from './AppEnv.js';

const route = createRoute({
  method: 'get',
  path: '/api/browser-policy',
  tags: ['config'],
  summary: 'Cờ cản thao tác Inspect theo môi trường runtime',
  responses: {
    200: {
      description: 'Cấu hình giao diện công khai, không chứa dữ liệu sức khỏe',
      content: { 'application/json': { schema: browserPolicySchema } },
    },
  },
});

export function registerBrowserPolicyRoute(app: OpenAPIHono<AppEnv>, blockInspect: boolean): void {
  app.openapi(route, (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json({ blockInspect }, 200);
  });
}
