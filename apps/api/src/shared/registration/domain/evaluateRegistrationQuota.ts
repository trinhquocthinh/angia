const WINDOWS = [
  { limit: 2, ms: 300_000 },
  { limit: 5, ms: 3_600_000 },
  { limit: 10, ms: 86_400_000 },
];

export function evaluateRegistrationQuota(timestamps: readonly number[], now: number) {
  const recent = [...timestamps].sort((a, b) => b - a);
  let retryAfterSeconds = 0;
  for (const window of WINDOWS) {
    const last = recent[window.limit - 1];
    if (last !== undefined && last > now - window.ms) {
      retryAfterSeconds = Math.max(retryAfterSeconds, Math.ceil((last + window.ms - now) / 1000));
    }
  }
  return { blocked: retryAfterSeconds > 0, retryAfterSeconds };
}
