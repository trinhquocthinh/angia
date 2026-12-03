import type { Database } from '@src/shared/db/createDatabase.js';
import { RegistrationQuotaExceeded } from '../application/RegistrationQuotaExceeded.js';
import { RegistrationQuotaUnavailable } from '../application/RegistrationQuotaUnavailable.js';
import { readRegistrationQuota } from './readRegistrationQuota.js';

export async function assertRegistrationQuota(db: Pick<Database, 'execute'>, ipHash: string): Promise<void> {
  const decision = await readRegistrationQuota(db, ipHash).catch(() => {
    throw new RegistrationQuotaUnavailable();
  });
  if (decision.blocked) throw new RegistrationQuotaExceeded(decision.retryAfterSeconds);
}
