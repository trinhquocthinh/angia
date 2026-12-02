import { OpenAPIHono } from '@hono/zod-openapi';
import { expect, it } from 'vitest';
import type { AppEnv } from './AppEnv.js';
import { createStubApp } from '@src/shared/test/createStubApp.js';
import { registerBrowserPolicyRoute } from './registerBrowserPolicyRoute.js';

it('cấu hình phím Inspect công khai, không yêu cầu đăng nhập và không cache', async () => {
  const response = await createStubApp().request('/api/browser-policy');
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual({ blockInspect: false });
});

it.each([true, false])('chỉ trả cờ Inspect runtime, không có cấu hình chống bot: %s', async (enabled) => {
  const app = new OpenAPIHono<AppEnv>();
  registerBrowserPolicyRoute(app, enabled);
  expect(await (await app.request('/api/browser-policy')).json()).toEqual({ blockInspect: enabled });
});
