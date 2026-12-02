import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const registrationProofUses = pgTable(
  'registration_proof_uses',
  {
    jtiHash: text('jti_hash').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('registration_proof_uses_expires_idx').on(t.expiresAt)],
);
