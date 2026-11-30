import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accounts } from '@src/shared/db/schema/index.js';
import type { GuideRepository } from '../application/ports.js';

export function createGuideRepository(db: Database): GuideRepository {
  return {
    async completeOnboarding(accountId, now) {
      await db
        .update(accounts)
        .set({
          onboardingCompletedAt: sql`COALESCE(${accounts.onboardingCompletedAt}, ${now.toISOString()}::timestamptz)`,
        })
        .where(and(eq(accounts.id, accountId), isNull(accounts.deletedAt)));
    },
  };
}
