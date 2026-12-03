import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Context } from 'hono';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { binarySecurityHeaders } from '@src/shared/http/binarySecurityHeaders.js';
import {
  createBinaryStreamGuard,
  type BinaryStreamLimitsConfig,
} from '@src/shared/http/createBinaryStreamGuard.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import type { DataExportDependencies } from '../application/ports.js';
import { getDataExport } from '../application/getDataExport.js';
import { openDataExport } from '../application/openDataExport.js';
import { requestDataExport } from '../application/requestDataExport.js';
import {
  dataExportFileRoute,
  dataExportStatusRoute,
  requestDataExportRoute,
} from './dataExportRouteDefinitions.js';

const EXPORT_PER_MINUTE_DEFAULT = 10;
const EXPORT_MAX_CONCURRENT_DEFAULT = 3;
const EXPORT_BUSY_RETRY_AFTER_SECONDS = 10;

async function serveDataExportFile(
  c: Context<AppEnv>,
  deps: DataExportDependencies,
  exportId: string,
  exportGuard: ReturnType<typeof createBinaryStreamGuard>,
) {
  const session = c.get('session');
  if (!session) return c.json(...errorJson('ERR_UNAUTHENTICATED'));
  const guarded = await exportGuard.run(session.account.id, async (hold) => {
    const file = await openDataExport(deps, session.account.id, exportId);
    if (!file) return null;
    return { file, body: hold(file.body) };
  });
  if (!guarded.ok) {
    c.header('Retry-After', String(guarded.retryAfterSeconds));
    return c.json(...errorJson(guarded.code));
  }
  if (!guarded.value) return c.json(...errorJson('ERR_NOT_FOUND'));
  const { file, body } = guarded.value;
  c.header('Content-Type', 'application/zip');
  if (file.contentLength !== undefined) c.header('Content-Length', String(file.contentLength));
  c.header('Content-Disposition', `attachment; filename="${file.filename}"`);
  return c.body(body, 200);
}

export function registerDataExportRoutes(
  app: OpenAPIHono<AppEnv>,
  deps: DataExportDependencies,
  limits?: BinaryStreamLimitsConfig,
): void {
  const exportGuard = createBinaryStreamGuard({
    route: 'data-export-file',
    perMinute: limits?.exportPerMinute ?? EXPORT_PER_MINUTE_DEFAULT,
    maxConcurrent: limits?.exportMaxConcurrent ?? EXPORT_MAX_CONCURRENT_DEFAULT,
    retryAfterSeconds: EXPORT_BUSY_RETRY_AFTER_SECONDS,
    ...(limits?.now ? { now: limits.now } : {}),
  });
  app.use('/api/me/data-exports/:id/file', binarySecurityHeaders());
  app.openapi(requestDataExportRoute, async (c) => {
    const session = c.get('session');
    if (!session) return c.json(...errorJson('ERR_UNAUTHENTICATED'));
    const { scope } = c.req.valid('json');
    const result = await requestDataExport(deps.repository, {
      accountId: session.account.id,
      familyId: session.family?.id ?? null,
      role: session.role,
      profileId: scope === 'self' ? null : scope.profileId,
    });
    if (!result.ok) {
      if (result.code === 'ERR_RATE_LIMITED') c.header('Retry-After', String(result.retryAfterSeconds));
      return c.json(...errorJson(result.code));
    }
    return c.json({ exportId: result.exportId }, 202);
  });
  app.openapi(dataExportStatusRoute, async (c) => {
    const session = c.get('session');
    if (!session) return c.json(...errorJson('ERR_UNAUTHENTICATED'));
    const row = await getDataExport(deps, session.account.id, c.req.valid('param').id);
    if (!row) return c.json(...errorJson('ERR_NOT_FOUND'));
    return c.json({ status: row.status, expiresAt: row.expiresAt?.toISOString() ?? null }, 200);
  });
  app.openapi(dataExportFileRoute, (c) => serveDataExportFile(c, deps, c.req.valid('param').id, exportGuard));
}
