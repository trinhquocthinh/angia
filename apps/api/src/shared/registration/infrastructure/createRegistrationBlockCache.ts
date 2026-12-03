import type { RegistrationBlockCache } from '../application/RegistrationBlockCache.js';

export function createRegistrationBlockCache(
  now: () => number = Date.now,
  capacity = 5000,
): RegistrationBlockCache {
  const entries = new Map<string, number>();
  return {
    get(key) {
      const expiry = entries.get(key);
      if (expiry === undefined) return null;
      if (expiry <= now()) {
        entries.delete(key);
        return null;
      }
      return Math.max(1, Math.ceil((expiry - now()) / 1000));
    },
    block(key, seconds) {
      entries.delete(key);
      if (entries.size >= capacity) entries.delete(entries.keys().next().value!);
      entries.set(key, now() + seconds * 1000);
    },
  };
}
