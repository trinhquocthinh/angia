import type { CSSProperties } from 'react';
import { useChristmasSeason } from './useChristmasSeason';
import './snowfall.css';

type FlakeSpec = {
  x: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
};

type FlakeStyle = CSSProperties & {
  '--snow-x': string;
  '--snow-size': string;
  '--snow-opacity': string;
  '--snow-duration': string;
  '--snow-delay': string;
  '--snow-drift': string;
};

// Danh sách 22 bông tuyết cố định trải đều theo chiều ngang, tránh lệch SSR/CSR và không cần vòng lặp JS.
const SNOWFLAKES: readonly FlakeSpec[] = [
  { x: 4, size: 6, opacity: 0.72, duration: 15.5, delay: -2.4, drift: 18 },
  { x: 11, size: 4.5, opacity: 0.56, duration: 18.2, delay: -9.1, drift: -14 },
  { x: 17, size: 7.5, opacity: 0.8, duration: 13.4, delay: -5.2, drift: 22 },
  { x: 23, size: 5, opacity: 0.62, duration: 16.8, delay: -12.6, drift: -18 },
  { x: 29, size: 6.5, opacity: 0.74, duration: 14.6, delay: -1.3, drift: 16 },
  { x: 35, size: 4.5, opacity: 0.52, duration: 19.4, delay: -7.8, drift: -12 },
  { x: 41, size: 7, opacity: 0.78, duration: 13.8, delay: -11.2, drift: 20 },
  { x: 47, size: 5.5, opacity: 0.65, duration: 16.2, delay: -4.1, drift: -16 },
  { x: 53, size: 6, opacity: 0.7, duration: 15.1, delay: -14.0, drift: 14 },
  { x: 59, size: 4.5, opacity: 0.54, duration: 18.8, delay: -6.5, drift: -20 },
  { x: 65, size: 7.5, opacity: 0.82, duration: 12.9, delay: -3.2, drift: 18 },
  { x: 71, size: 5, opacity: 0.6, duration: 17.4, delay: -10.4, drift: -15 },
  { x: 77, size: 6.5, opacity: 0.75, duration: 14.2, delay: -0.9, drift: 22 },
  { x: 83, size: 4.5, opacity: 0.55, duration: 19.0, delay: -8.3, drift: -14 },
  { x: 89, size: 7, opacity: 0.78, duration: 13.6, delay: -13.1, drift: 16 },
  { x: 95, size: 5.5, opacity: 0.64, duration: 16.5, delay: -4.9, drift: -18 },
  { x: 8, size: 5, opacity: 0.58, duration: 17.6, delay: -15.2, drift: 12 },
  { x: 26, size: 6, opacity: 0.68, duration: 15.8, delay: -6.8, drift: -16 },
  { x: 44, size: 5, opacity: 0.6, duration: 17.9, delay: -2.1, drift: 15 },
  { x: 62, size: 6.5, opacity: 0.72, duration: 14.9, delay: -11.7, drift: -19 },
  { x: 80, size: 5.5, opacity: 0.64, duration: 16.4, delay: -5.6, drift: 14 },
  { x: 92, size: 6, opacity: 0.7, duration: 15.3, delay: -9.8, drift: -12 },
];

export const SNOWFLAKE_COUNT = SNOWFLAKES.length;

function toFlakeStyle(flake: FlakeSpec): FlakeStyle {
  return {
    '--snow-x': `${flake.x}%`,
    '--snow-size': `${flake.size}px`,
    '--snow-opacity': String(flake.opacity),
    '--snow-duration': `${flake.duration}s`,
    '--snow-delay': `${flake.delay}s`,
    '--snow-drift': `${flake.drift}px`,
  };
}

type Props = {
  /** Ghi đè trạng thái hiển thị; bỏ trống để tự bật theo mùa Noel giờ Việt Nam. */
  active?: boolean | undefined;
};

/** Lớp phủ tuyết rơi nhẹ thuần CSS, không chặn thao tác và tự ẩn khi giảm chuyển động. */
export function Snowfall({ active }: Props = {}) {
  const isSeason = useChristmasSeason();
  if (!(active ?? isSeason)) return null;

  return (
    <div className="seasonal-snowfall" aria-hidden="true">
      {SNOWFLAKES.map((flake, index) => (
        <span key={index} className="seasonal-snowflake" style={toFlakeStyle(flake)} />
      ))}
    </div>
  );
}
