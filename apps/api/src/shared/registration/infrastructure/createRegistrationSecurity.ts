import { createHmac } from 'node:crypto';
import { sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { createRegistrationProofService } from '@src/shared/registrationProof/createRegistrationProofService.js';
import type { RegistrationSecurity } from '../application/RegistrationSecurity.js';
import { createRegistrationBlockCache } from './createRegistrationBlockCache.js';

export function createRegistrationSecurity(
  db: Database,
  secret: string,
  ipHashSecret = secret,
): RegistrationSecurity {
  return {
    hashIp: (ip) => createHmac('sha256', ipHashSecret).update(`registration-ip:${ip}`).digest('hex'),
    blockCache: createRegistrationBlockCache(),
    proof: createRegistrationProofService({
      secret,
      async consume(jtiHash, expiresAt) {
        const result = await db.execute(sql`INSERT INTO registration_proof_uses (jti_hash, expires_at)
          SELECT ${jtiHash}, ${expiresAt.toISOString()}::timestamptz
          WHERE ${expiresAt.toISOString()}::timestamptz > statement_timestamp()
          ON CONFLICT DO NOTHING RETURNING jti_hash`);
        return result.rows.length === 1;
      },
    }),
  };
}
