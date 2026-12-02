import type { RegistrationMonitorDependencies } from './ports.js';

export async function monitorRegistrations(deps: RegistrationMonitorDependencies): Promise<void> {
  try {
    await deps.repository.cleanup();
    if (!deps.notifier) return;
    const count = await deps.repository.countRecent();
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('invalid_count');
    await deps.notifier.push(count < 20 ? 'up' : 'down');
  } catch {
    throw new Error('registration_monitor_failed');
  }
}
