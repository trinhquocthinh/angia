import { sql } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const registrationEvents = pgTable(
  'registration_events',
  {
    // Không FK: xoá identity vật lý không được giải phóng quota sớm.
    accountId: uuid('account_id').primaryKey(),
    ipHash: text('ip_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
  },
  (t) => [
    index('registration_events_ip_created_idx').on(t.ipHash, t.createdAt),
    index('registration_events_created_idx').on(t.createdAt),
  ],
);
