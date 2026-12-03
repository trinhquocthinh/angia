import { sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { evaluateRegistrationQuota } from '../domain/evaluateRegistrationQuota.js';

export async function readRegistrationQuota(db: Pick<Database, 'execute'>, ipHash: string) {
  const { rows } = await db.execute<{ checked_at: Date; times: number[] }>(sql`
    SELECT statement_timestamp() AS checked_at,
      COALESCE(json_agg(extract(epoch FROM recent.created_at) * 1000), '[]'::json) AS times
    FROM (SELECT created_at FROM registration_events
      WHERE ip_hash = ${ipHash} AND created_at > statement_timestamp() - interval '24 hours'
      ORDER BY created_at DESC LIMIT 10) AS recent
  `);
  const row = rows[0]!;
  return evaluateRegistrationQuota(row.times, new Date(row.checked_at).getTime());
}
