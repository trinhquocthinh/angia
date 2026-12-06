import { describe, expect, it, vi } from 'vitest';
import { buildDemoTimeline } from './buildDemoTimeline.js';
import { createDemoWriter } from './createDemoWriter.js';
import type { SeedDemoContext } from './SeedDemoContext.js';
import { seedDemoTestFixture } from './seedDemoTestFixture.js';
import { seedDemoVitals } from './seedDemoVitals.js';
import { vnTimestamp } from './seedFakeFamilyVitalsAndPain.js';

describe('Nhiệt độ hồ sơ trẻ em', () => {
  it('Chạy lại không nhân đôi mốc đo khi nhà không có hồ sơ người lớn', async () => {
    const f = seedDemoTestFixture();
    const writer = createDemoWriter(f.tx, f.envelope);
    const existing: Array<{ measuredAt: Date }> = [];
    vi.spyOn(f.tx, 'select').mockReturnValue({ from: () => ({ where: async () => existing }) } as never);
    const ctx: SeedDemoContext = {
      tx: f.tx,
      envelope: f.envelope,
      writer,
      familyId: f.familyId,
      profileId: f.profiles[2]!,
      ownerAccountId: f.ownerId,
      actor: { id: f.linkedId, displayName: 'Mẫu' },
      mainAccountIds: [f.ownerId],
      today: '2026-12-06',
      now: new Date('2026-12-06'),
      timeline: buildDemoTimeline('2026-12-06', 4),
      upload: f.upload,
    };
    await seedDemoVitals(ctx, true);
    existing.push(
      ...ctx.timeline
        .filter((d) => d.index % 2 === 0)
        .map((d) => ({ measuredAt: vnTimestamp(d.date, '07:00') })),
    );
    await seedDemoVitals(ctx, true);
    expect(writer.counts.temperature_readings).toBe(14);
    expect(f.rows.measurements).toBeUndefined();
    expect(f.rows.temperature_readings!.every((r) => r.recordedByAccountId === f.ownerId)).toBe(true);
  });
});
