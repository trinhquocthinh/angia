import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

const apiSrc = fileURLToPath(new URL('./apps/api/src', import.meta.url));
const workerSrc = fileURLToPath(new URL('./apps/worker/src', import.meta.url));
const webSrc = fileURLToPath(new URL('./apps/web/src', import.meta.url));
const baseExclude = [...configDefaults.exclude, '**/.claude/**', '**/._*'];

// Mỗi workspace có alias @src riêng nên tách thành từng project con.
const aliasFor = (dir: string) => ({ '@src': dir });

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['apps/*/src/features/*/{domain,application}/**/*.ts'],
      exclude: ['**/*.test.ts', '**/ports.ts'],
      thresholds: { lines: 80 },
    },
    projects: [
      {
        extends: false,
        resolve: { alias: aliasFor(apiSrc) },
        test: {
          name: 'unit',
          include: [
            'apps/api/src/**/*.test.ts',
            'packages/*/src/**/*.test.ts',
            'tooling/**/*.test.ts',
            'scripts/**/*.test.ts',
          ],
          exclude: [...baseExclude, '**/*.int.test.ts'],
          environment: 'node',
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
      {
        extends: false,
        resolve: { alias: aliasFor(workerSrc) },
        test: {
          name: 'unit-worker',
          include: ['apps/worker/src/**/*.test.ts'],
          exclude: [...baseExclude, '**/*.int.test.ts'],
          environment: 'node',
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
      {
        extends: false,
        resolve: { alias: aliasFor(webSrc) },
        test: {
          name: 'unit-web',
          include: ['apps/web/src/**/*.test.{ts,tsx}'],
          exclude: baseExclude,
          environment: 'node',
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
      {
        extends: false,
        resolve: { alias: aliasFor(apiSrc) },
        test: {
          name: 'int',
          globalSetup: ['./apps/api/src/shared/test/intGlobalSetup.ts'],
          include: ['apps/api/src/**/*.int.test.ts', 'apps/api/test/**/*.int.test.ts'],
          // Đo hiệu năng chạy riêng (`yarn test:perf`): chạy song song với cả bộ int thì số đo nhiễu theo tải máy.
          exclude: [...baseExclude, '**/*.perf.int.test.ts'],
          environment: 'node',
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
      {
        extends: false,
        resolve: { alias: aliasFor(apiSrc) },
        test: {
          name: 'perf-db',
          globalSetup: ['./apps/api/src/shared/test/intGlobalSetup.ts'],
          include: ['apps/api/src/**/*.perf.int.test.ts'],
          exclude: baseExclude,
          environment: 'node',
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
      {
        extends: false,
        resolve: { alias: aliasFor(workerSrc) },
        test: {
          name: 'int-worker',
          include: ['apps/worker/src/**/*.int.test.ts'],
          exclude: baseExclude,
          environment: 'node',
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
