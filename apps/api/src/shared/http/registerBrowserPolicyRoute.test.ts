import { OpenAPIHono } from '@hono/zod-openapi';
import { expect, it } from 'vitest';
import type { AppEnv } from './AppEnv.js';
import { createStubApp } from '@src/shared/test/createStubApp.js';
import { registerBrowserPolicyRoute } from './registerBrowserPolicyRoute.js';

it('cấu hình trình duyệt công khai, không yêu cầu đăng nhập và không cache', async () => {
  const response = await createStubApp().request('/api/browser-policy');
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual({ blockInspect: false, gaMeasurementId: null });
});

it.each([
  { blockInspect: true, gaMeasurementId: 'G-ABCD1234EF' },
  { blockInspect: false, gaMeasurementId: null },
])('trả đúng cờ Inspect và mã đo lường runtime: %j', async (policy) => {
  const app = new OpenAPIHono<AppEnv>();
  registerBrowserPolicyRoute(app, policy);
  expect(await (await app.request('/api/browser-policy')).json()).toEqual(policy);
});
