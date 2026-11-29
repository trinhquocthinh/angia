import type { GuideRepository } from './ports.js';

export async function completeOnboarding(input: {
  repository: GuideRepository;
  accountId: string;
  familyId: string | null;
  now: Date;
}): Promise<{ ok: true } | { ok: false; code: 'ERR_FORBIDDEN' }> {
  if (input.familyId === null) return { ok: false, code: 'ERR_FORBIDDEN' };
  await input.repository.completeOnboarding(input.accountId, input.now);
  return { ok: true };
}
