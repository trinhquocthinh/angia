import { currentVietnamYear } from './currentVietnamYear';

// BR-033: chỉ hiển thị giá trị + đơn vị + thời điểm, không tính BMI hay đánh giá tốt/xấu.
export function formatMetricNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
}

export function formatBodyMetricsText(heightCm: number | null, weightKg: number | null): string | null {
  const parts: string[] = [];
  if (heightCm !== null) parts.push(`${formatMetricNumber(heightCm)} cm`);
  if (weightKg !== null) parts.push(`${formatMetricNumber(weightKg)} kg`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function formatMeasurementStamp(
  measuredOn: string,
  measuredTime: string | null,
  referenceYear = currentVietnamYear(),
): string {
  const [year = '', month = '', day = ''] = measuredOn.split('-');
  const datePart = Number(year) === referenceYear ? `${day}/${month}` : `${day}/${month}/${year}`;
  return measuredTime ? `${measuredTime}, ${datePart}` : datePart;
}
