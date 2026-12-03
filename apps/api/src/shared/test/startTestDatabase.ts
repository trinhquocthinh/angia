import { setTimeout } from 'node:timers/promises';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import pg from 'pg';

const POSTGRES_IMAGE = 'postgres:16-alpine';
const OWNER_ROLE = 'angia_test';
export const APP_ROLE = 'angia_test_app';
const APP_PASSWORD = 'angia_test_app';

export interface TestDatabase {
  container: { stop(): Promise<unknown> };
  ownerUrl: string;
  appUrl: string;
}

export interface StartTestDatabaseOptions {
  maxConnections?: number;
}

// Dựng PostgreSQL rỗng với 2 role giống SIT/dev: owner chạy migration, app NOBYPASSRLS cho runtime.
export async function startTestDatabase(options: StartTestDatabaseOptions = {}): Promise<TestDatabase> {
  const builder = new PostgreSqlContainer(POSTGRES_IMAGE)
    .withDatabase('angia_test')
    .withUsername(OWNER_ROLE)
    .withPassword(OWNER_ROLE);
  if (options.maxConnections) {
    // Cluster dùng chung nhiều worker cần hạn mức kết nối cao hơn mặc định 100 của PostgreSQL.
    builder.withCommand(['postgres', '-c', `max_connections=${options.maxConnections}`]);
  }
  const container = await builder.start();
  const ownerUrl = container.getConnectionUri();
  const stop = container.stop.bind(container);
  // pool.end() trả về trước khi socket đóng; PostgreSQL tắt nhanh gửi 57P01 cho backend chưa thoát.
  container.stop = async (options) => {
    await waitForClientsToDisconnect(ownerUrl);
    return stop(options);
  };
  await createAppRole(ownerUrl);
  const appUrl = new URL(ownerUrl);
  appUrl.username = APP_ROLE;
  appUrl.password = APP_PASSWORD;
  return { container, ownerUrl, appUrl: appUrl.toString() };
}

export async function waitForClientsToDisconnect(ownerUrl: string, databaseName?: string): Promise<void> {
  const client = new pg.Client({ connectionString: ownerUrl });
  try {
    await client.connect();
    const deadline = Date.now() + 2_000;
    while (Date.now() < deadline) {
      const result = databaseName
        ? await client.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM pg_stat_activity
             WHERE backend_type = 'client backend' AND pid <> pg_backend_pid() AND datname = $1`,
            [databaseName],
          )
        : await client.query<{ n: number }>(`
            SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE backend_type = 'client backend' AND pid <> pg_backend_pid()
          `);
      if (result.rows[0]?.n === 0) return;
      await setTimeout(50);
    }
  } finally {
    await client.end();
  }
}

// Cùng quyền với docker/dev/postgres-initdb/01-app-role.sh.
async function createAppRole(ownerUrl: string): Promise<void> {
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE ROLE ${APP_ROLE} LOGIN PASSWORD '${APP_PASSWORD}' NOBYPASSRLS;
      GRANT CONNECT ON DATABASE angia_test TO ${APP_ROLE};
      GRANT USAGE ON SCHEMA public TO ${APP_ROLE};
      ALTER DEFAULT PRIVILEGES FOR ROLE ${OWNER_ROLE} IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${APP_ROLE};
      ALTER DEFAULT PRIVILEGES FOR ROLE ${OWNER_ROLE} IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO ${APP_ROLE};
    `);
  } finally {
    await client.end();
  }
}
