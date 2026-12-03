import { selfReadOnlyPolicies } from './selfReadOnlyPolicies.js';
import { foreignKey, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { accounts } from './accounts.js';
import { createdAtColumn, familyIdColumn, idColumn, selfIsolationPolicy } from './columns.js';
import { healthProfiles } from './healthProfiles.js';

// BR-055/SPEC-048: khoảng 25,0–50,0 và 34,0–43,0 kèm xác nhận kiểm ở Domain/Application trước khi mã hóa.
export const temperatureReadings = pgTable(
  'temperature_readings',
  {
    id: idColumn(),
    familyId: familyIdColumn(),
    healthProfileId: uuid('health_profile_id').notNull(),
    celsius: text('celsius').notNull(),
    measuredAt: timestamp('measured_at', { withTimezone: true }).notNull(),
    recordedByAccountId: uuid('recorded_by_account_id').references(() => accounts.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAtColumn(),
  },
  (t) => [
    foreignKey({
      name: 'temperature_readings_profile_family_fk',
      columns: [t.healthProfileId, t.familyId],
      foreignColumns: [healthProfiles.id, healthProfiles.familyId],
    }).onDelete('cascade'),
    index('temperature_readings_profile_measured_idx').on(t.healthProfileId, t.measuredAt),
    ...selfReadOnlyPolicies(),
    selfIsolationPolicy('health_profile_id'),
  ],
);
