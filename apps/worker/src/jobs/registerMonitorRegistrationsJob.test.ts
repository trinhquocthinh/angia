import type { PgBoss } from 'pg-boss';
import { expect, it, vi } from 'vitest';
import { registerMonitorRegistrationsJob } from './registerMonitorRegistrationsJob.js';
it('đăng ký mỗi phút kể cả khi tắt notifier và che lỗi job', async () => {
  const boss = { createQueue: vi.fn(), schedule: vi.fn(), work: vi.fn() };
  const logger = { info: vi.fn(), error: vi.fn() };
  const repository = {
    cleanup: vi.fn(async () => ({ events: 0, proofs: 0 })),
    countRecent: vi.fn(async () => 0),
  };
  await registerMonitorRegistrationsJob(boss as unknown as PgBoss, { repository }, logger);
  expect(boss.schedule).toHaveBeenCalledWith('monitor-registrations', '* * * * *', null, {
    tz: 'Asia/Ho_Chi_Minh',
  });
  const handle = boss.work.mock.calls[0]?.[2] as (jobs: { id: string }[]) => Promise<void>;
  await handle([]);
  expect(repository.cleanup).not.toHaveBeenCalled();
  await handle([{ id: 'secret-job' }]);
  expect(repository.cleanup).toHaveBeenCalledOnce();
  repository.cleanup.mockRejectedValueOnce(new Error('https://kuma/api/push/secret'));
  await expect(handle([{ id: 'secret-job' }])).rejects.toThrow(/^registration_monitor_failed$/);
  expect(JSON.stringify(logger.error.mock.calls)).not.toContain('secret');
});
