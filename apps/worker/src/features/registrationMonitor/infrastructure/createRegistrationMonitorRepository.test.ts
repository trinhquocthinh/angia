import type pg from 'pg';
import { expect, it, vi } from 'vitest';
import { createRegistrationMonitorRepository } from './createRegistrationMonitorRepository.js';
it('chỉ đếm sự kiện trong cửa sổ DB 60 phút', async () => {
  const query = vi.fn(async (_sql: string) => ({ rows: [{ count: '20' }] }));
  expect(await createRegistrationMonitorRepository({ query } as unknown as pg.Pool).countRecent()).toBe(20);
  expect(query.mock.calls[0]?.[0]).toMatch(
    /registration_events[\s\S]*statement_timestamp\(\) - interval '60 minutes'/,
  );
});
it('dọn proof hết hạn và event hơn 25 giờ với mỗi batch tối đa 1000 dòng', async () => {
  const query = vi.fn(async (_sql: string) => ({ rowCount: 2 }));
  expect(await createRegistrationMonitorRepository({ query } as unknown as pg.Pool).cleanup()).toEqual({
    proofs: 2,
    events: 2,
  });
  expect(query).toHaveBeenCalledTimes(2);
  expect(query.mock.calls[0]?.[0]).toMatch(/expires_at < statement_timestamp\(\)[\s\S]*LIMIT 1000/);
  expect(query.mock.calls[1]?.[0]).toMatch(
    /created_at < statement_timestamp\(\) - interval '25 hours'[\s\S]*LIMIT 1000/,
  );
});
