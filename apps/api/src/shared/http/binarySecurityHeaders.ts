import { createMiddleware } from 'hono/factory';
import type { AppEnv } from './AppEnv.js';

// SPEC-088 (BR-089): cô lập phản hồi nhị phân (ảnh chứng từ & gói ZIP xuất), cấm nhúng/thực thi script.
export function binarySecurityHeaders() {
  return createMiddleware<AppEnv>(async (c, next) => {
    c.header('Cache-Control', 'no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Content-Security-Policy', "default-src 'none'; sandbox");
    c.header('Cross-Origin-Resource-Policy', 'same-origin');
    await next();
  });
}
