import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { HEALTH_SCHEMA_ENCRYPTION } from './expectedHealthSchemaEncryption.js';
import { NON_HEALTH_SCHEMA_ENCRYPTION } from './expectedNonHealthSchemaEncryption.js';

export type ColumnEncryptionClass = 'enc1' | 'hmac1' | 'dedicated_crypto' | 'plaintext_metadata';

export interface TableEncryptionSpec {
  readonly ownerColumn: string | null;
  readonly columns: Readonly<Record<string, ColumnEncryptionClass>>;
}

export interface AuditedTableInfo {
  readonly name: string;
  readonly columns: ReadonlyArray<{ readonly name: string; readonly columnType: string }>;
}

const CLASSIFIED_COLUMN_TYPES = new Set(['PgText', 'PgVarchar', 'PgChar', 'PgJsonb', 'PgJson', 'PgArray']);
const JSON_COLUMN_TYPES = new Set(['PgJsonb', 'PgJson']);

export const SCHEMA_ENCRYPTION_INVENTORY: Readonly<Record<string, TableEncryptionSpec>> = {
  ...HEALTH_SCHEMA_ENCRYPTION,
  ...NON_HEALTH_SCHEMA_ENCRYPTION,
};

export function extractDrizzleTables(moduleExports: Record<string, unknown>): AuditedTableInfo[] {
  return Object.values(moduleExports)
    .filter((value): value is PgTable => is(value, PgTable))
    .map((table) => {
      const cfg = getTableConfig(table);
      return {
        name: cfg.name,
        columns: cfg.columns.map((column) => ({ name: column.name, columnType: column.columnType })),
      };
    });
}

function auditTableColumns(table: AuditedTableInfo, spec: TableEncryptionSpec, errors: string[]): void {
  const colMap = new Map(table.columns.map((col) => [col.name, col.columnType]));
  for (const col of table.columns) {
    if (CLASSIFIED_COLUMN_TYPES.has(col.columnType) && !spec.columns[col.name]) {
      errors.push(`Cột chưa khai báo phân loại mã hóa: ${table.name}.${col.name} (${col.columnType})`);
    }
  }
  for (const [colName, classification] of Object.entries(spec.columns)) {
    const colType = colMap.get(colName);
    if (!colType) {
      errors.push(`Khai báo dư cột không tồn tại trong schema: ${table.name}.${colName}`);
      continue;
    }
    if ((classification === 'enc1' || classification === 'hmac1') && colType !== 'PgText') {
      errors.push(`Cột ${classification} phải có kiểu PgText: ${table.name}.${colName} (${colType})`);
    }
  }
}

function auditOwnerAndJsonRules(table: AuditedTableInfo, spec: TableEncryptionSpec, errors: string[]): void {
  const colNames = new Set(table.columns.map((col) => col.name));
  const classes = Object.values(spec.columns);
  const usesFamilyCrypto = classes.includes('enc1') || classes.includes('hmac1');
  if (usesFamilyCrypto) {
    if (!spec.ownerColumn || !colNames.has(spec.ownerColumn)) {
      errors.push(
        `Thiếu hoặc sai ownerColumn cho AAD trên bảng ${table.name}: ${spec.ownerColumn ?? 'null'}`,
      );
    }
    if (!colNames.has('id') || !colNames.has('family_id')) {
      errors.push(`Bảng dùng enc1/hmac1 phải có id và family_id để dựng AAD: ${table.name}`);
    }
  } else if (spec.ownerColumn !== null) {
    errors.push(`Bảng không dùng enc1/hmac1 phải đặt ownerColumn = null: ${table.name}`);
  }
  if (classes.includes('enc1')) {
    for (const col of table.columns) {
      if (JSON_COLUMN_TYPES.has(col.columnType)) {
        errors.push(`Bảng enc1 không được giữ cột JSON plaintext: ${table.name}.${col.name}`);
      }
    }
  }
}

export function auditSchemaEncryptionInventory(
  tables: ReadonlyArray<AuditedTableInfo>,
  inventory: Readonly<Record<string, TableEncryptionSpec>>,
): string[] {
  const errors: string[] = [];
  const tableMap = new Map(tables.map((t) => [t.name, t]));
  for (const table of tables) {
    const spec = inventory[table.name];
    if (!spec) {
      errors.push(`Bảng chưa đăng ký trong SCHEMA_ENCRYPTION_INVENTORY: ${table.name}`);
      continue;
    }
    auditTableColumns(table, spec, errors);
    auditOwnerAndJsonRules(table, spec, errors);
  }
  for (const name of Object.keys(inventory)) {
    if (!tableMap.has(name)) {
      errors.push(`Bảng trong inventory không còn tồn tại ở schema Drizzle: ${name}`);
    }
  }
  return errors;
}
