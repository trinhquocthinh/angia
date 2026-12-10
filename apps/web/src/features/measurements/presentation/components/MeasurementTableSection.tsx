import { MoreButton } from '@src/features/documents/presentation/components/MoreButton';
import type { MeasurementKind } from '../../application/ports';
import type { useProfileMeasurements } from '../../application/useProfileMeasurements';
import { MeasurementTable } from './MeasurementTable';

type MeasurementTableSectionProps = {
  profileId?: string | undefined;
  kind: MeasurementKind;
  measurements: ReturnType<typeof useProfileMeasurements>;
};

// Khung "Bảng số đo chi tiết"; F09a: còn trang sau thì hiện "Xem thêm" dưới bảng.
export function MeasurementTableSection({ profileId, kind, measurements }: MeasurementTableSectionProps) {
  const rows = measurements.data?.pages.flatMap((page) => page.items) ?? [];
  const settled = !measurements.isPending && !measurements.isError;
  return (
    <section
      aria-labelledby="measurement-table-title"
      className="profile-bento-card flex min-w-0 max-w-full flex-col gap-4 p-4 sm:p-5 lg:p-6"
    >
      <h2 id="measurement-table-title" className="auth-heading text-heading-2 font-semibold text-accent">
        Bảng số đo chi tiết
      </h2>
      <MeasurementTable
        profileId={profileId}
        kind={kind}
        measurements={rows}
        loading={measurements.isPending}
        error={measurements.isError}
        retry={() => void measurements.refetch()}
      />
      {settled && measurements.hasNextPage && (
        <MoreButton
          loading={measurements.isFetchingNextPage}
          load={() => void measurements.fetchNextPage()}
        />
      )}
    </section>
  );
}
