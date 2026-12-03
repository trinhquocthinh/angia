import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { inject } from 'vitest';
import { APP_ROLE, type TestDatabase, waitForClientsToDisconnect } from './startTestDatabase.js';

// Khóa phiên trên DB postgres để các worker song song không đụng lỗi 55006 khi cùng clone từ 1 template.
const TEMPLATE_CLONE_LOCK_KEY = 424242;
const IDENTIFIER_PATTERN = /^[a-z_][a-z0-9_]*$/;

function withDatabaseName(connectionString: string, databaseName: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${databaseName}`;
  return url.toString();
}

function assertSafeIdentifier(identifier: string): string {
  if (!IDENTIFIER_PATTERN.test(identifier)) {
    throw new Error(`Tên cơ sở dữ liệu không hợp lệ: ${identifier}`);
  }
  return identifier;
}

// Clone DB đã migrate sẵn từ container chung do intGlobalSetup cung cấp.
export async function startMigratedTestDatabase(): Promise<TestDatabase> {
  const provided = inject('angiaTestDb');
  if (!provided) {
    throw new Error('Thiếu ngữ cảnh angiaTestDb; cần đăng ký intGlobalSetup trong vitest.config.ts.');
  }
  const template = assertSafeIdentifier(provided.template);
  const dbName = assertSafeIdentifier(`t_${randomBytes(8).toString('hex')}`);
  const adminUrl = withDatabaseName(provided.ownerUrl, 'postgres');

  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    await admin.query('SELECT pg_advisory_lock($1)', [TEMPLATE_CLONE_LOCK_KEY]);
    try {
      await admin.query(`CREATE DATABASE "${dbName}" TEMPLATE "${template}"`);
      // Đảm bảo role app luôn kết nối được DB clone kể cả khi PUBLIC bị thu hồi quyền CONNECT.
      await admin.query(`GRANT CONNECT ON DATABASE "${dbName}" TO ${APP_ROLE}`);
    } finally {
      await admin.query('SELECT pg_advisory_unlock($1)', [TEMPLATE_CLONE_LOCK_KEY]);
    }
  } finally {
    await admin.end();
  }

  return {
    ownerUrl: withDatabaseName(provided.ownerUrl, dbName),
    appUrl: withDatabaseName(provided.appUrl, dbName),
    container: {
      stop: async () => {
        await waitForClientsToDisconnect(adminUrl, dbName);
        const dropClient = new pg.Client({ connectionString: adminUrl });
        await dropClient.connect();
        try {
          await dropClient.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
        } finally {
          await dropClient.end();
        }
      },
    },
  };
}
