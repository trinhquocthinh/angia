import type { RegistrationNotifier } from '../application/ports.js';

export function createKumaRegistrationNotifier(
  pushUrl: string,
  fetcher: typeof fetch = fetch,
): RegistrationNotifier {
  return {
    async push(status) {
      try {
        const url = new URL(pushUrl);
        url.searchParams.set('status', status);
        url.searchParams.set(
          'msg',
          status === 'up' ? 'registration_count_below_20' : 'registration_count_at_least_20',
        );
        const response = await fetcher(url, {
          signal: AbortSignal.timeout(5_000),
          redirect: 'error',
        });
        if (!response.ok) throw new Error('http_failed');
        const body: unknown = await response.json();
        if (!body || typeof body !== 'object' || !('ok' in body) || body.ok !== true)
          throw new Error('kuma_failed');
      } catch {
        throw new Error('registration_notification_failed');
      }
    },
  };
}
