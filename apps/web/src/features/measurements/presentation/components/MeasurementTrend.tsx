import { lazy, Suspense } from 'react';
import type { PeriodBand } from '@src/features/adherence/application/periodBands';
import { buildTrendLines } from '../../application/buildTrendLines';
import { describeSeries } from '../../application/describeSeries';
import type { MeasurementKind, MeasurementSeries } from '../../application/ports';
import { MeasurementStatCards } from './MeasurementStatCards';
import { SeriesDataTable } from './SeriesDataTable';

const MeasurementTrendChart = lazy(() =>
  import('./MeasurementTrendChart').then((module) => ({ default: module.MeasurementTrendChart })),
);

const MIN_CHART_POINTS = 4;

type Props = {
  kind: MeasurementKind;
  weeks: number;
  range: { from: string; to: string };
  series: MeasurementSeries;
  /** Dải nền giai đoạn của thuốc đang chọn (E5-S3-T2), đã cắt theo khoảng. */
  bands: PeriodBand[];
};

export const ChartSkeleton = () => (
  <div
    role="status"
    aria-label="Đang tải biểu đồ"
    className="h-72 animate-pulse rounded-2xl bg-accent-soft motion-reduce:animate-none"
  />
);

const REFERENCE_NOTE = {
  blood_pressure:
    'Vạch ngang “Mốc BYT”: 135/85 mmHg, ngưỡng huyết áp tự đo tại nhà theo QĐ 3192/QĐ-BYT, chỉ để đối chiếu.',
  glucose:
    'Vạch ngang “Mốc BYT”: 3,9 và 10,0 mmol/L, đường huyết mao mạch theo QĐ 5481/QĐ-BYT, chỉ để đối chiếu.',
} as const;

// Rỗng → câu nhắc; < 4 điểm → thẻ thống kê; đủ điểm → biểu đồ (aria-hidden) + bảng số liệu ẩn.
export function MeasurementTrend({ kind, weeks, range, series, bands }: Props) {
  const { points } = series;
  if (points.length === 0)
    return (
      <p className="rounded-2xl bg-accent-soft px-6 py-10 text-center text-caption text-text-secondary">
        Chưa có số đo trong {weeks} tuần gần đây.
      </p>
    );
  if (points.length < MIN_CHART_POINTS) return <MeasurementStatCards points={points} weeks={weeks} />;
  const lines = buildTrendLines(kind, points);
  const emptyWeeks = series.weeks.filter((week) => !week.hasMeasurement).length;
  return (
    <div className="flex flex-col gap-2">
      <div className="h-72" aria-hidden="true">
        <Suspense fallback={<ChartSkeleton />}>
          <MeasurementTrendChart lines={lines} range={range} bands={bands} />
        </Suspense>
      </div>
      <p className="text-caption text-text-secondary">{REFERENCE_NOTE[kind]}</p>
      {lines.some((line) => line.bridges.length > 0) && (
        <p className="text-caption text-text-secondary">Nét chấm mảnh: đoạn nối qua tuần chưa đo.</p>
      )}
      <SeriesDataTable
        caption={describeSeries(kind, { ...range, points: points.length, emptyWeeks })}
        points={points}
      />
    </div>
  );
}
