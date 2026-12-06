import { and, eq, inArray } from 'drizzle-orm';
import { exerciseNotes, painEntries, painIssues } from '../../apps/api/src/shared/db/schema/index.js';
import { SeedFakeError } from './SeedFakeError.js';
import { vnTimestamp } from './seedFakeFamilyVitalsAndPain.js';
import type { SeedDemoContext } from './SeedDemoContext.js';

export async function seedDemoPain(ctx: SeedDemoContext) {
  const scope = { familyId: ctx.familyId, healthProfileId: ctx.profileId };
  const actor = { createdByAccountId: ctx.actor.id, updatedByAccountId: ctx.actor.id };
  const findExisting = async () => {
    const [existing] = await ctx.tx
      .select({ id: painIssues.id })
      .from(painIssues)
      .where(
        and(
          eq(painIssues.familyId, ctx.familyId),
          eq(painIssues.healthProfileId, ctx.profileId),
          eq(painIssues.status, 'tracking'),
          inArray(
            painIssues.locationHmac,
            ctx.envelope.blindIndexAllVersions('pain_issues', 'location_hmac', 'lower_back:center'),
          ),
        ),
      );
    return existing?.id;
  };
  let painIssueId = await findExisting();
  painIssueId ??= await ctx.writer.insert(
    painIssues,
    {
      ...scope,
      ...actor,
      region: 'lower_back',
      side: 'center',
      title: 'Đau lưng dưới khi ngồi lâu',
      status: 'tracking',
      locationHmac: '',
    },
    true,
  );
  painIssueId ??= await findExisting();
  if (!painIssueId) throw new SeedFakeError('Không tìm được vấn đề đau mẫu sau khi xử lý trùng vị trí.');
  for (const day of ctx.timeline) {
    if (day.index % 5 !== 0 && day.index % 5 !== 2) continue;
    await ctx.writer.insert(painEntries, {
      ...scope,
      ...actor,
      painIssueId,
      level: String(day.painLevel),
      recordedAt: vnTimestamp(day.date, '18:30'),
      note: 'Ghi nhận sau thời gian ngồi làm việc',
    });
  }
  await ctx.writer.insert(exerciseNotes, {
    ...scope,
    ...actor,
    painIssueId,
    name: 'Giãn cơ lưng 10 phút',
    source: 'self',
    startDate: ctx.timeline[0]!.date,
  });
}
