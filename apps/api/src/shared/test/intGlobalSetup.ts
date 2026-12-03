import type { TestProject } from 'vitest/node';
import pg from 'pg';
import { runMigrations } from '../db/runMigrations.js';
import { startTestDatabase, waitForClientsToDisconnect } from './startTestDatabase.js';

export interface ProvidedTestDatabase {
  ownerUrl: string;
  appUrl: string;
  template: string;
}

declare module 'vitest' {
  export interface ProvidedContext {
    angiaTestDb: ProvidedTestDatabase;
  }
}

const TEMPLATE_DB = 'angia_test';
const SHARED_MAX_CONNECTIONS = 400;

function toAdminUrl(ownerUrl: string): string {
  const url = new URL(ownerUrl);
  url.pathname = '/postgres';
  return url.toString();
}

// Dựng 1 PostgreSQL chung cho cả đợt chạy int, migrate sẵn một lần rồi đánh dấu template để mỗi file test clone nhanh.
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const db = await startTestDatabase({ maxConnections: SHARED_MAX_CONNECTIONS });
  try {
    await runMigrations(db.ownerUrl);
    const adminUrl = toAdminUrl(db.ownerUrl);
    // Đóng hết kết nối tới DB mẫu trước khi đánh dấu IS_TEMPLATE để tránh lỗi đang có session truy cập.
    await waitForClientsToDisconnect(adminUrl, TEMPLATE_DB);
    const admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    try {
      await admin.query(`ALTER DATABASE "${TEMPLATE_DB}" IS_TEMPLATE true`);
    } finally {
      await admin.end();
    }
    project.provide('angiaTestDb', {
      ownerUrl: db.ownerUrl,
      appUrl: db.appUrl,
      template: TEMPLATE_DB,
    });
  } catch (error) {
    await db.container.stop();
    throw error;
  }
  return async () => {
    await db.container.stop();
  };
}
