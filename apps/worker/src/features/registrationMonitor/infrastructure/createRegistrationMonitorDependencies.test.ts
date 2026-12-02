import type pg from 'pg';
import { expect, it } from 'vitest';
import { createRegistrationMonitorDependencies } from './createRegistrationMonitorDependencies.js';
it('luôn tạo repository, chỉ tạo notifier khi có URL do vận hành đặt', () => {
  const pool = {} as pg.Pool;
  expect(createRegistrationMonitorDependencies(pool).notifier).toBeUndefined();
  expect(createRegistrationMonitorDependencies(pool, 'https://kuma/api/push/token').notifier).toBeDefined();
});
