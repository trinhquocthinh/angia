import { createHmac } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { deriveDomainSecretKey } from '@src/shared/crypto/deriveDomainSecret.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { createRegistrationProofService } from '@src/shared/registrationProof/createRegistrationProofService.js';
import type { RegistrationSecurity } from '../application/RegistrationSecurity.js';
import { createRegistrationBlockCache } from './createRegistrationBlockCache.js';

const REGISTRATION_IP_INFO = 'angia:registration-ip:v1';

export function createRegistrationSecurity(
  db: Database,
  secret: string,
  ipHashSecret = secret,
): RegistrationSecurity {
  const ipKey = deriveDomainSecretKey(ipHashSecret, REGISTRATION_IP_INFO);
  return {
    hashIp: (ip) => createHmac('sha256', ipKey).update(`registration-ip:${ip}`).digest('hex'),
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
