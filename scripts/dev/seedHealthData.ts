import { and, eq } from 'drizzle-orm';
import pg from 'pg';
import { createDatabase } from '../../apps/api/src/shared/db/createDatabase.js';
import { healthProfiles } from '../../apps/api/src/shared/db/schema/index.js';
import { withFamilyScope } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { loadReminderSeedOptions } from './loadReminderSeedOptions.js';
import { readReminderSeedActors } from './readReminderSeedActors.js';
import { seedHealthProfileData } from './seedHealthProfileData.js';

async function main() {
  const options = loadReminderSeedOptions(process.env, process.argv.slice(2));
  const pool = new pg.Pool({ connectionString: options.connectionString });
  try {
    const db = createDatabase(pool);
    const reports = await db.transaction(async (tx) => {
      const actors = await readReminderSeedActors(tx, options.usernames);
      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      const results = [];
      for (const familyId of new Set(actors.map((actor) => actor.familyId!))) {
        const familyActors = actors.filter((a) => a.familyId === familyId);
        const mainActor = familyActors.find((a) => a.role === 'main') ?? familyActors[0]!;
        const seeded = await withFamilyScope(tx, familyId, async (scoped) => {
          const profiles = await scoped
            .select({
              id: healthProfiles.id,
              displayName: healthProfiles.displayName,
              birthYear: healthProfiles.birthYear,
              vitalsEnabled: healthProfiles.vitalsEnabled,
            })
            .from(healthProfiles)
            .where(and(eq(healthProfiles.familyId, familyId), eq(healthProfiles.consentStatus, 'confirmed')));
          const entries = [];
          for (const profile of profiles) {
            entries.push(
              await seedHealthProfileData(
                scoped,
                familyId,
                { ...profile, birthYear: profile.birthYear === null ? null : Number(profile.birthYear) },
                mainActor.id,
                today,
              ),
            );
          }
          return entries;
        });
        results.push({ usernames: familyActors.map((a) => a.username), today, profiles: seeded });
      }
      return results;
    });
    console.log(JSON.stringify(reports, null, 2));
    console.log('Seed dữ liệu UI diễn biến, xét nghiệm, nhiệt độ và thuốc Khi cần đã hoàn tất.');
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const cause = error instanceof Error ? error.cause : null;
  const detail = cause instanceof Error ? cause.message : error instanceof Error ? error.message : '';
  console.error('Seed thất bại; transaction đã rollback.', detail);
  process.exitCode = 1;
});
