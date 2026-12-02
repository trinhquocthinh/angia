import type { PgBoss } from 'pg-boss';
import type { Logger } from 'pino';
import type { RegistrationMonitorDependencies } from '@src/features/registrationMonitor/application/ports.js';
import { monitorRegistrations } from '@src/features/registrationMonitor/application/monitorRegistrations.js';

export async function registerMonitorRegistrationsJob(
  boss: PgBoss,
  deps: RegistrationMonitorDependencies,
  logger: Pick<Logger, 'info' | 'error'>,
): Promise<void> {
  const queue = 'monitor-registrations';
  await boss.createQueue(queue, { policy: 'singleton', retryLimit: 0, expireInSeconds: 50 });
  await boss.schedule(queue, '* * * * *', null, { tz: 'Asia/Ho_Chi_Minh' });
  await boss.work(queue, { batchSize: 1 }, async ([job]) => {
    if (!job) return;
    try {
      await monitorRegistrations(deps);
    } catch {
      logger.error({ failed: 1 }, 'Không thể hoàn tất giám sát đăng ký');
      throw new Error('registration_monitor_failed');
    }
  });
}
