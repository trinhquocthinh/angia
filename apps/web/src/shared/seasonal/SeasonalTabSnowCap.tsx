import { useChristmasSeason } from './useChristmasSeason';
import './seasonal-snow-edge.css';

type Props = {
  /** Ghi đè trạng thái hiển thị; bỏ trống để tự bật theo mùa Noel giờ Việt Nam. */
  active?: boolean | undefined;
};

/** Mũ tuyết nhỏ hiện mượt trên biểu tượng tab đang chọn của thanh menu dưới trong mùa Noel. */
export function SeasonalTabSnowCap({ active }: Props = {}) {
  const isSeason = useChristmasSeason();
  if (!(active ?? isSeason)) return null;

  return (
    <span className="seasonal-tab-snow-cap" aria-hidden="true">
      <svg viewBox="0 0 46 14" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          className="seasonal-tab-drift"
          d="M 5 9 C 9 2.5, 17 2, 23 4.5 C 29 2, 37 2.5, 41 9 C 36 11.5, 31 8.5, 25 10.5 C 19 12, 13 8.8, 5 9 Z"
        />
        <path
          className="seasonal-frost-star is-s3"
          d="M 8 0.5 L 8.9 2.7 L 11.1 3.6 L 8.9 4.5 L 8 6.7 L 7.1 4.5 L 4.9 3.6 L 7.1 2.7 Z"
        />
      </svg>
    </span>
  );
}
