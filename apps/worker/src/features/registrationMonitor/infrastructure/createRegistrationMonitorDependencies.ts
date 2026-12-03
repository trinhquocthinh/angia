import type pg from 'pg';
import type { RegistrationMonitorDependencies } from '../application/ports.js';
import { createRegistrationMonitorRepository } from './createRegistrationMonitorRepository.js';
import { createKumaRegistrationNotifier } from './createKumaRegistrationNotifier.js';

export function createRegistrationMonitorDependencies(
  pool: pg.Pool,
  pushUrl?: string,
): RegistrationMonitorDependencies {
  return {
    repository: createRegistrationMonitorRepository(pool),
    ...(pushUrl ? { notifier: createKumaRegistrationNotifier(pushUrl) } : {}),
  };
}
