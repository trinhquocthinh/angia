import type { OpenAPIHono } from '@hono/zod-openapi';
import { except } from 'hono/combine';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { binarySecurityHeaders } from '@src/shared/http/binarySecurityHeaders.js';

// SPEC-088 (BR-089): gắn Cache-Control: no-store & nosniff mặc định cho mọi /api/* trừ /api/legal/current,
// đồng thời gắn CSP sandbox + CORP: same-origin cho hai route stream nhị phân (cả khi 401/403/404/429/503).
export function registerHealthDataCacheHeaders(app: OpenAPIHono<AppEnv>): void {
  app.use(
    '/api/*',
    except('/api/legal/current', async (c, next) => {
      c.header('Cache-Control', 'no-store');
      c.header('X-Content-Type-Options', 'nosniff');
      await next();
    }),
  );
  app.use('/api/source-documents/:id/image', binarySecurityHeaders());
  app.use('/api/me/data-exports/:id/file', binarySecurityHeaders());
}
