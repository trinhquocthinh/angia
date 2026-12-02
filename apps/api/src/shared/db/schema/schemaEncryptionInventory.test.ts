import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { is } from 'drizzle-orm';
import { getTableConfig, jsonb, pgTable, PgTable, text, uuid } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  deriveFamilySubkeys,
  EncryptionIntegrityError,
  generateFamilyDek,
  openColumn,
  sealColumn,
} from '@angia/crypto';
import * as schema from './index.js';
import {
  auditSchemaEncryptionInventory,
  extractDrizzleTables,
  SCHEMA_ENCRYPTION_INVENTORY,
} from '@src/shared/test/schemaEncryptionInventory.js';

const EXPECTED_ENC1_TABLES = [
  'adherence_periods',
  'as_needed_doses',
  'consent_invitations',
  'dose_confirmations',
  'exercise_notes',
  'extractions',
  'health_profiles',
  'lab_results',
  'measurements',
  'medication_courses',
  'pain_entries',
  'pain_issues',
  'prescription_items',
  'prescriptions',
  'reminders',
  'temperature_readings',
].sort();

const EXPECTED_HMAC1_TABLES = [
  'adherence_periods',
  'lab_results',
  'medication_courses',
  'pain_issues',
  'prescription_items',
  'source_documents',
].sort();

const HELPER_SCHEMA_FILES = new Set(['index.ts', 'columns.ts', 'newId.ts', 'selfReadOnlyPolicies.ts']);

async function collectDirectoryTableNames(): Promise<string[]> {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  const files = readdirSync(dir).filter(
    (name) => name.endsWith('.ts') && !name.endsWith('.test.ts') && !HELPER_SCHEMA_FILES.has(name),
  );
  const names = new Set<string>();
  for (const file of files) {
    const mod = (await import(pathToFileURL(`${dir}/${file}`).href)) as Record<string, unknown>;
    for (const exported of Object.values(mod)) {
      if (is(exported, PgTable)) names.add(getTableConfig(exported).name);
    }
  }
  return [...names].sort();
}

describe('TC-958: cổng kiểm kê phân loại mã hóa toàn bộ bảng Drizzle và AAD owner_id', () => {
  it('TC-958: kiểm kê toàn bộ 62 bảng Drizzle phân loại đủ mọi cột text/jsonb/text[] và khớp Tech Spec §11.2', async () => {
    const indexedTables = extractDrizzleTables(schema);
    expect(indexedTables).toHaveLength(62);
    expect(indexedTables.map((t) => t.name).sort()).toEqual(await collectDirectoryTableNames());
    expect(auditSchemaEncryptionInventory(indexedTables, SCHEMA_ENCRYPTION_INVENTORY)).toEqual([]);

    const enc1Tables = Object.entries(SCHEMA_ENCRYPTION_INVENTORY)
      .filter(([, spec]) => Object.values(spec.columns).includes('enc1'))
      .map(([name]) => name)
      .sort();
    const hmac1Tables = Object.entries(SCHEMA_ENCRYPTION_INVENTORY)
      .filter(([, spec]) => Object.values(spec.columns).includes('hmac1'))
      .map(([name]) => name)
      .sort();
    expect(enc1Tables).toEqual(EXPECTED_ENC1_TABLES);
    expect(hmac1Tables).toEqual(EXPECTED_HMAC1_TABLES);

    for (const table of indexedTables) {
      if (!EXPECTED_ENC1_TABLES.includes(table.name)) continue;
      expect(table.columns.filter((c) => c.columnType === 'PgJsonb' || c.columnType === 'PgJson')).toEqual(
        [],
      );
    }
  });

  it('TC-958: báo lỗi CI ngay khi thêm cột text hoặc jsonb chưa khai báo phân loại mã hóa', () => {
    const mutated = pgTable('prescriptions', {
      id: uuid('id').primaryKey(),
      familyId: uuid('family_id').notNull(),
      healthProfileId: uuid('health_profile_id').notNull(),
      facility: text('facility'),
      diagnosis: text('diagnosis'),
      unreviewedNote: text('unreviewed_note'),
      unreviewedMeta: jsonb('unreviewed_meta'),
    });
    const tables = extractDrizzleTables(schema).map((t) =>
      t.name === 'prescriptions' ? extractDrizzleTables({ mutated })[0]! : t,
    );
    const errors = auditSchemaEncryptionInventory(tables, SCHEMA_ENCRYPTION_INVENTORY);
    expect(errors.some((e) => e.includes('prescriptions.unreviewed_note'))).toBe(true);
    expect(errors.some((e) => e.includes('prescriptions.unreviewed_meta'))).toBe(true);
  });

  it('TC-958: báo lỗi CI khi thêm bảng mới chưa đăng ký, cột khai báo dư, hoặc cột enc1 dùng kiểu jsonb', () => {
    const base = extractDrizzleTables(schema);
    const extraTable = pgTable('unregistered_table', { id: uuid('id').primaryKey(), note: text('note') });
    const badType = pgTable('prescriptions', {
      id: uuid('id').primaryKey(),
      familyId: uuid('family_id').notNull(),
      healthProfileId: uuid('health_profile_id').notNull(),
      facility: text('facility'),
      diagnosis: jsonb('diagnosis'),
    });

    const missingTableErr = auditSchemaEncryptionInventory(
      [...base, ...extractDrizzleTables({ extraTable })],
      SCHEMA_ENCRYPTION_INVENTORY,
    );
    expect(missingTableErr.some((e) => e.includes('unregistered_table'))).toBe(true);

    const extraColumnErr = auditSchemaEncryptionInventory(base, {
      ...SCHEMA_ENCRYPTION_INVENTORY,
      families: { ownerColumn: null, columns: { name: 'plaintext_metadata', ghost: 'plaintext_metadata' } },
    });
    expect(extraColumnErr.some((e) => e.includes('families.ghost'))).toBe(true);

    const badEnc1TypeErr = auditSchemaEncryptionInventory(
      base.map((t) => (t.name === 'prescriptions' ? extractDrizzleTables({ badType })[0]! : t)),
      SCHEMA_ENCRYPTION_INVENTORY,
    );
    expect(badEnc1TypeErr.some((e) => e.includes('prescriptions.diagnosis'))).toBe(true);
  });

  it('TC-958: tráo ciphertext sang hồ sơ khác trong cùng gia đình bị từ chối do owner_id trong AAD không khớp', () => {
    const ownerColumn = SCHEMA_ENCRYPTION_INVENTORY.prescriptions?.ownerColumn;
    expect(ownerColumn).toBe('health_profile_id');
    const subkeys = deriveFamilySubkeys(generateFamilyDek(), '11111111-1111-4111-8111-111111111111', 1);
    const rowId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const ciphertext = sealColumn(
      subkeys,
      {
        familyId: '11111111-1111-4111-8111-111111111111',
        ownerId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        table: 'prescriptions',
        rowId,
        column: 'diagnosis',
      },
      'Tăng huyết áp vô căn',
    );
    expect(() =>
      openColumn(
        subkeys,
        {
          familyId: '11111111-1111-4111-8111-111111111111',
          ownerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          table: 'prescriptions',
          rowId,
          column: 'diagnosis',
        },
        ciphertext,
      ),
    ).toThrow(EncryptionIntegrityError);
  });
});
