import { useId } from 'react';

const LEFT_SHADOW_PATH =
  'M 0 11 C 18 3, 46 3, 68 8 C 90 13, 118 4, 152 10 L 152 15 C 124 12, 98 18, 70 15 C 44 12, 20 18, 0 15 Z';
const LEFT_CAP_PATH =
  'M 0 9 C 18 1, 46 1, 68 6 C 90 11, 118 2, 152 8 L 152 13 C 124 10, 98 16, 70 13 C 44 10, 20 16, 0 13 Z';
const RIGHT_SHADOW_PATH =
  'M 223 10 C 256 4, 286 13, 308 8 C 330 3, 357 3, 375 11 L 375 15 C 355 18, 331 12, 305 15 C 277 18, 251 12, 223 15 Z';
const RIGHT_CAP_PATH =
  'M 223 8 C 256 2, 286 11, 308 6 C 330 1, 357 1, 375 9 L 375 13 C 355 16, 331 10, 305 13 C 277 16, 251 10, 223 13 Z';
const STAR_PATH = 'M 4 0.4 L 5 3 L 7.6 4 L 5 5 L 4 7.6 L 3 5 L 0.4 4 L 3 3 Z';

/** Dải tuyết đọng viền trên và hai ngôi sao băng cho thanh menu dưới di động. */
export function SeasonalBottomNavSnowDecor() {
  const gradId = useId();
  return (
    <div className="seasonal-mobile-snow-bar">
      <svg viewBox="0 0 375 22" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" className="seasonal-snow-stop-top" />
            <stop offset="68%" className="seasonal-snow-stop-mid" />
            <stop offset="100%" className="seasonal-snow-stop-bot" />
          </linearGradient>
        </defs>
        <path className="seasonal-snow-shadow" d={LEFT_SHADOW_PATH} />
        <path className="seasonal-snow-cap" fill={`url(#${gradId})`} d={LEFT_CAP_PATH} />
        <path className="seasonal-snow-shadow" d={RIGHT_SHADOW_PATH} />
        <path className="seasonal-snow-cap" fill={`url(#${gradId})`} d={RIGHT_CAP_PATH} />
      </svg>
      <svg
        className="seasonal-mobile-star is-left"
        viewBox="0 0 8 8"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path className="seasonal-frost-star is-s1" d={STAR_PATH} />
      </svg>
      <svg
        className="seasonal-mobile-star is-right"
        viewBox="0 0 8 8"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path className="seasonal-frost-star is-s2" d={STAR_PATH} />
      </svg>
    </div>
  );
}
