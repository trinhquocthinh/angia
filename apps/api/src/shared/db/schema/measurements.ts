import { selfReadOnlyPolicies } from './selfReadOnlyPolicies.js';
import { sql } from 'drizzle-orm';
import { boolean, check, date, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAtColumn, familyIdColumn, selfIsolationPolicy, idColumn } from './columns.js';
import { healthProfiles } from './healthProfiles.js';
import { sourceDocuments } from './sourceDocuments.js';

export const measurements = pgTable(
  'measurements',
  {
    id: idColumn(),
    familyId: familyIdColumn(),
    healthProfileId: uuid('health_profile_id')
      .notNull()
      .references(() => healthProfiles.id, { onDelete: 'cascade' }),
    sourceDocumentId: uuid('source_document_id').references(() => sourceDocuments.id, {
      onDelete: 'cascade',
    }),
    kind: text('kind', { enum: ['blood_pressure', 'blood_glucose'] }).notNull(),
    measuredOn: date('measured_on').notNull(),
    measuredTime: text('measured_time'),
    systolic: text('systolic'),
    diastolic: text('diastolic'),
    pulse: text('pulse'),
    glucoseValue: text('glucose_value'),
    glucoseUnit: text('glucose_unit'),
    manualWithoutSource: boolean('manual_without_source').notNull().default(false),
    createdAt: createdAtColumn(),
  },
  (t) => [
    index('measurements_profile_kind_date_idx').on(t.healthProfileId, t.kind, t.measuredOn),
    check('measurements_kind_valid', sql`${t.kind} IN ('blood_pressure', 'blood_glucose')`),
    // BR-014: dữ liệu lâm sàng truy được nguồn hoặc đánh dấu nhập tay.
    check(
      'measurements_has_source',
      sql`${t.sourceDocumentId} IS NOT NULL OR ${t.manualWithoutSource} = true`,
    ),
    ...selfReadOnlyPolicies(),
    selfIsolationPolicy('health_profile_id'),
  ],
);
