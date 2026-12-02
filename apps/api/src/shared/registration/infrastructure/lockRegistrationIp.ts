import { sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { RegistrationQuotaUnavailable } from '../application/RegistrationQuotaUnavailable.js';

export async function lockRegistrationIp(tx: Pick<Database, 'execute'>, ipHash: string): Promise<void> {
  try {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'registration:' + ipHash}, 0))`);
  } catch {
    throw new RegistrationQuotaUnavailable();
  }
}
