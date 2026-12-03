import { Hono } from 'hono';
import { describe, expect, it, vi } from 'vitest';
import { createRegistrationBlockCache } from '@src/shared/registration/infrastructure/createRegistrationBlockCache.js';
import { rateLimitPolicies } from '../domain/rateLimitPolicies.js';
import { rateLimitByIp } from './rateLimitByIp.js';

describe('Phản hồi chặn không đặt cookie', () => {
  it.each([false, true])('loại cookie đã được middleware trước đặt, store lỗi = %s', async (fails) => {
    const app = new Hono();
    app.use('*', async (c, next) => {
      c.header('Set-Cookie', 'old-session=refreshed');
      await next();
    });
    app.use(
      '*',
      rateLimitByIp(
        {
          store: {
            increment: async () => {
              if (fails) throw new Error('db');
              return 11;
            },
            read: async () => 0,
          },
          keyHasher: () => 'hash',
          now: () => 0,
        },
        rateLimitPolicies.register,
        () => 'ip',
      ),
    );
    app.post('/', (c) => c.text('Không được gọi'));
    const response = await app.request('/', { method: 'POST' });
    expect(response.status).toBe(fails ? 503 : 429);
    expect(response.headers.get('set-cookie')).toBeNull();
  });
});

it('sau khi kho chuẩn chặn, request lặp từ RAM không tiếp tục increment PostgreSQL', async () => {
  const increment = vi.fn(async () => 11);
  const app = new Hono();
  app.use(
    '*',
    rateLimitByIp(
      {
        store: { increment, read: async () => 0 },
        keyHasher: () => 'key',
        now: () => 0,
      },
      rateLimitPolicies.register,
      () => 'ip',
      createRegistrationBlockCache(() => 0),
    ),
  );
  app.post('/', (c) => c.text('Không được tới use case'));
  for (let i = 0; i < 50; i++) expect((await app.request('/', { method: 'POST' })).status).toBe(429);
  expect(increment).toHaveBeenCalledOnce();
});
