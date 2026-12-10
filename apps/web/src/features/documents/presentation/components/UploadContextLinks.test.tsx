import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { FamilyUsage } from '@angia/contracts';
import type { ProfileListItem } from '@src/features/profiles/application/ports';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    params,
    search,
    children,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    params?: Record<string, string>;
    search?: Record<string, string | undefined>;
  }) => {
    const base = params
      ? Object.entries(params).reduce((acc, [key, value]) => acc.replace(`$${key}`, value), to)
      : to;
    const query = search
      ? new URLSearchParams(
          Object.entries(search).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
        ).toString()
      : '';
    return (
      <a {...props} href={query ? `${base}?${query}` : base}>
        {children}
      </a>
    );
  },
}));

const { FamilyUsageCard } = await import('./FamilyUsageCard');
const { ManualEntryLink } =
  await import('@src/features/measurements/presentation/components/ManualEntryLink');
const { OnboardingStepItem } = await import('@src/features/guide/presentation/checklist/OnboardingStepItem');
const { MedicationCatalog } = await import('@src/features/medications/presentation/MedicationCatalog');
const { LabSeriesList } = await import('@src/features/labResults/presentation/LabSeriesList');
const { MeasurementTable } =
  await import('@src/features/measurements/presentation/components/MeasurementTable');
const { EntryListPlaceholder } = await import('../entries/EntryListPlaceholder');

const exhaustedUsage: FamilyUsage = {
  storage: { usedBytes: 1024, limitBytes: 1024 * 1024 * 100 },
  dailyUploads: { used: 1, limit: 20, resetsAt: '2026-11-27T00:00:00Z' },
  pendingJobs: { used: 0, limit: 5 },
  aiOcr: {
    month: '2026-11',
    usedPercent: 100,
    anyUsed: true,
    exhausted: true,
    reason: 'scan_quota_exhausted',
  },
};

describe('SPEC-008 & SPEC-011 — ngữ cảnh CTA Nhập tay và Tải ảnh', () => {
  it('mọi CTA Nhập tay từ ngoài truyền ?type=prescription', () => {
    expect(renderToStaticMarkup(<ManualEntryLink profileId="p-1" />)).toContain(
      'href="/profiles/p-1/manual?type=prescription"',
    );
    expect(renderToStaticMarkup(<FamilyUsageCard usage={exhaustedUsage} manualProfileId="p-1" />)).toContain(
      'href="/profiles/p-1/manual?type=prescription"',
    );
    const stepHtml = renderToStaticMarkup(
      <OnboardingStepItem
        step={{
          id: 'first-prescription',
          order: 4,
          title: 'Tạo đơn thuốc đầu tiên',
          description: 'Mô tả',
          done: false,
          optional: false,
        }}
        current
        unlinkedProfile={null}
        firstConfirmed={{ id: 'p-1', displayName: 'Mẹ' } as ProfileListItem}
        onLinkProfile={() => undefined}
        onSkipLink={() => undefined}
      />,
    );
    expect(stepHtml).toContain('href="/profiles/p-1/manual?type=prescription"');
    expect(stepHtml).toContain('href="/upload?profileId=p-1&amp;type=prescription"');
  });

  it('CTA Tải ảnh trên các tab hồ sơ truyền ?profileId và ?type tương ứng', () => {
    const medHtml = renderToStaticMarkup(
      <MedicationCatalog
        profileId="p-1"
        data={{ today: '2026-11-26', courses: [] }}
        loading={false}
        error={false}
        retry={() => undefined}
      />,
    );
    expect(medHtml).toContain('href="/upload?profileId=p-1&amp;type=prescription"');

    const labHtml = renderToStaticMarkup(
      <LabSeriesList profileId="p-1" data={[]} loading={false} error={false} retry={() => undefined} />,
    );
    expect(labHtml).toContain('href="/upload?profileId=p-1&amp;type=lab_result"');

    const measHtml = renderToStaticMarkup(
      <MeasurementTable
        profileId="p-1"
        kind="blood_pressure"
        measurements={[]}
        loading={false}
        error={false}
        retry={() => undefined}
      />,
    );
    expect(measHtml).toContain('href="/upload?profileId=p-1&amp;type=device_reading"');

    const docsWithType = renderToStaticMarkup(
      <EntryListPlaceholder state="empty" retry={() => undefined} profileId="p-1" type="prescription" />,
    );
    expect(docsWithType).toContain('href="/upload?profileId=p-1&amp;type=prescription"');

    const docsOnlyProfile = renderToStaticMarkup(
      <EntryListPlaceholder state="empty" retry={() => undefined} profileId="p-1" />,
    );
    expect(docsOnlyProfile).toContain('href="/upload?profileId=p-1"');
  });
});
