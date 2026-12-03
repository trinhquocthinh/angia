import { openQueueMailText, type HealthMasterKeyRing } from '@angia/crypto';
import type pg from 'pg';

const QUEUE_NAME = 'send-transactional-email';
const SEALED_KEK_RE = /^qmail1\.([a-zA-Z0-9_-]{1,32})\./;

function isJobPayloadInvalid(data: Record<string, unknown> | null, masterKeys: HealthMasterKeyRing): boolean {
  if (!data) return false;
  if (typeof data.text === 'string' && /#token=/i.test(data.text)) return true;
  if (typeof data.sealedText !== 'string') return false;
  const match = SEALED_KEK_RE.exec(data.sealedText);
  if (!match || !masterKeys.keys.has(match[1]!)) return true;
  if (typeof data.to !== 'string' || typeof data.subject !== 'string') return true;
  try {
    openQueueMailText(masterKeys, { to: data.to, subject: data.subject, sealedText: data.sealedText });
    return false;
  } catch {
    return true;
  }
}

// Kiểm hàng đợi pg-boss: không còn email #token= plaintext hoặc job qmail1.<old_kek> trước khi gỡ KEK cũ.
export async function countInvalidQueueEmailJobs(
  client: pg.Client,
  masterKeys: HealthMasterKeyRing,
): Promise<number> {
  const { rows: existsRows } = await client.query<{ exists: boolean }>(
    `SELECT to_regclass('pgboss.job') IS NOT NULL AS exists`,
  );
  if (!existsRows[0]?.exists) return 0;

  const { rows } = await client.query<{ data: Record<string, unknown> | null }>(
    `SELECT data FROM pgboss.job WHERE name = $1 AND state IN ('created', 'retry', 'active')`,
    [QUEUE_NAME],
  );
  let invalid = 0;
  for (const row of rows) {
    if (isJobPayloadInvalid(row.data, masterKeys)) invalid += 1;
  }
  return invalid;
}
