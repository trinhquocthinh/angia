import { sql } from 'drizzle-orm';
import {
  check,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { bytea, createdAtColumn, familySharedReadIsolationPolicy } from './columns.js';
import { families } from './families.js';
import { selfReadOnlyPolicies } from './selfReadOnlyPolicies.js';

const KEY_STATES = ['active', 'decrypt_only', 'retired'] as const;
const WRAPPING_MODES = ['server_kek_v1', 'member_wrapped_v2'] as const;

// Tech Spec §11.1: khóa DEK đa phiên bản theo gia đình, hỗ trợ withSelfScope (không NOT_SELF_SCOPE khi SELECT)
// và ghi/xoay qua role tách biệt (_key_admin); role _app chỉ được SELECT, INSERT.
export const familyDataKeys = pgTable(
  'family_data_keys',
  {
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    dekVersion: smallint('dek_version').notNull(),
    state: text('state', { enum: KEY_STATES }).notNull().default('active'),
    wrappingMode: text('wrapping_mode', { enum: WRAPPING_MODES }).notNull().default('server_kek_v1'),
    kekId: text('kek_id').notNull(),
    wrappedDek: bytea('wrapped_dek').notNull(),
    createdAt: createdAtColumn(),
    rotatedAt: timestamp('rotated_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.familyId, table.dekVersion] }),
    uniqueIndex('family_data_keys_active_unique')
      .on(table.familyId)
      .where(sql`${table.state} = 'active'`),
    check('family_data_keys_dek_version_valid', sql`${table.dekVersion} >= 1`),
    check('family_data_keys_state_valid', sql`${table.state} IN ('active', 'decrypt_only', 'retired')`),
    check(
      'family_data_keys_wrapping_mode_valid',
      sql`${table.wrappingMode} IN ('server_kek_v1', 'member_wrapped_v2')`,
    ),
    check('family_data_keys_kek_id_valid', sql`btrim(${table.kekId}) <> ''`),
    check(
      'family_data_keys_wrapped_dek_valid',
      sql`(${table.wrappingMode} = 'server_kek_v1' AND octet_length(${table.wrappedDek}) = 60) OR (${table.wrappingMode} = 'member_wrapped_v2' AND octet_length(${table.wrappedDek}) > 0)`,
    ),
    familySharedReadIsolationPolicy(),
    ...selfReadOnlyPolicies(),
  ],
);
