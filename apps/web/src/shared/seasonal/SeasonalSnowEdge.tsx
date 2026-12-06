import { lazy, Suspense } from 'react';
import { useChristmasSeason } from './useChristmasSeason';

// Trang trí tải sau để không tính vào gói JS ban đầu (NFR-1, ngân sách 200 KB).
const SeasonalSnowEdgeContent = lazy(() =>
  import('./SeasonalSnowEdgeContent').then((module) => ({ default: module.SeasonalSnowEdgeContent })),
);

type Props = {
  variant: 'header' | 'bottom-nav';
  /** Ghi đè trạng thái hiển thị; bỏ trống để tự bật theo mùa Noel giờ Việt Nam. */
  active?: boolean | undefined;
};

/** Viền tuyết đọng, nhũ băng góc và tuyết rơi xanh băng mùa Noel (Mẫu 5) cho header desktop và menu dưới. */
export function SeasonalSnowEdge({ variant, active }: Props) {
  const isSeason = useChristmasSeason();
  if (!(active ?? isSeason)) return null;
  return (
    <Suspense fallback={null}>
      <SeasonalSnowEdgeContent variant={variant} />
    </Suspense>
  );
}
