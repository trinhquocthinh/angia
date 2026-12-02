import type { Context } from 'hono';
import { errorJson } from '@src/shared/http/errorResponse.js';
import type { RegistrationSecurity } from '../application/RegistrationSecurity.js';
import type { RegistrationQuotaExceeded } from '../application/RegistrationQuotaExceeded.js';

export function registrationQuotaResponse(
  c: Context,
  error: RegistrationQuotaExceeded,
  security: RegistrationSecurity | undefined,
  ip: string,
) {
  security?.blockCache.block(`created:${ip}`, error.retryAfterSeconds);
  c.header('Retry-After', String(error.retryAfterSeconds));
  c.header('Set-Cookie', undefined);
  return c.json(...errorJson('ERR_RATE_LIMITED'));
}
