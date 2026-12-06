import { useId } from 'react';

const TOP_SHADOW_PATH =
  'M 88 11 C 122 3, 170 2, 218 8 C 258 13, 294 6, 336 10 C 376 14, 412 8, 452 11 C 484 13, 522 7, 566 10 C 610 13, 654 6, 702 10 C 750 14, 798 7, 846 10 C 892 13, 934 6, 982 10 C 1028 14, 1074 4, 1124 8 C 1166 12, 1198 3, 1216 13 L 1216 19 C 1188 14, 1160 21, 1120 17 C 1076 13, 1034 21, 984 16 C 936 11, 888 18, 838 15 C 788 12, 740 18, 692 15 C 644 12, 598 17, 554 14 C 508 11, 464 18, 418 15 C 372 12, 330 19, 282 15 C 234 11, 188 20, 140 16 C 118 14, 100 17, 88 15 Z';
const TOP_CAP_PATH =
  'M 88 9 C 122 1, 170 0, 218 6 C 258 11, 294 4, 336 8 C 376 12, 412 6, 452 9 C 484 11, 522 5, 566 8 C 610 11, 654 4, 702 8 C 750 12, 798 5, 846 8 C 892 11, 934 4, 982 8 C 1028 12, 1074 2, 1124 6 C 1166 10, 1198 1, 1216 11 L 1216 15 C 1188 11, 1160 18, 1120 14 C 1076 10, 1034 18, 984 13 C 936 8, 888 15, 838 12 C 788 9, 740 15, 692 12 C 644 9, 598 14, 554 11 C 508 8, 464 15, 418 12 C 372 9, 330 16, 282 12 C 234 8, 188 17, 140 13 C 118 11, 100 14, 88 12 Z';

const LEFT_ICICLES = [
  'M 14 0 L 24 0 L 19 16 C 18.6 17.5 17.4 17.5 17 16 Z',
  'M 30 0 L 38 0 L 34 11 C 33.7 12.2 32.8 12.2 32.5 11 Z',
  'M 52 0 L 63 0 L 57.5 21 C 57 22.8 55.6 22.8 55.1 21 Z',
  'M 70 0 L 77 0 L 73.5 10 C 73.2 11 72.4 11 72.1 10 Z',
] as const;

const RIGHT_ICICLES = [
  'M 33 0 L 40 0 L 36.5 10 C 36.2 11 35.4 11 35.1 10 Z',
  'M 47 0 L 58 0 L 52.5 20 C 52 21.8 50.6 21.8 50.1 20 Z',
  'M 72 0 L 80 0 L 76 12 C 75.7 13.1 74.8 13.1 74.5 12 Z',
  'M 86 0 L 96 0 L 91 16 C 90.6 17.5 89.4 17.5 89 16 Z',
] as const;

const TOP_GLINTS = [
  { cls: 'is-s1', d: 'M 164 1 L 165.4 4.6 L 169 6 L 165.4 7.4 L 164 11 L 162.6 7.4 L 159 6 L 162.6 4.6 Z' },
  {
    cls: 'is-s2',
    d: 'M 452 3 L 453.2 6.2 L 456.4 7.4 L 453.2 8.6 L 452 11.8 L 450.8 8.6 L 447.6 7.4 L 450.8 6.2 Z',
  },
  { cls: 'is-s3', d: 'M 846 2 L 847.4 5.6 L 851 7 L 847.4 8.4 L 846 12 L 844.6 8.4 L 841 7 L 844.6 5.6 Z' },
  {
    cls: 'is-s1',
    d: 'M 1124 1 L 1125.5 4.8 L 1129.3 6.3 L 1125.5 7.8 L 1124 11.6 L 1122.5 7.8 L 1118.7 6.3 L 1122.5 4.8 Z',
  },
] as const;

/** Dải tuyết đọng viền trên, nhũ băng hai góc và ánh sao băng cho header desktop. */
export function SeasonalHeaderSnowDecor() {
  const gradId = useId();
  return (
    <>
      <div className="seasonal-desktop-snow-top">
        <svg viewBox="0 0 1232 32" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" className="seasonal-snow-stop-top" />
              <stop offset="66%" className="seasonal-snow-stop-mid" />
              <stop offset="100%" className="seasonal-snow-stop-bot" />
            </linearGradient>
          </defs>
          <path className="seasonal-snow-shadow" d={TOP_SHADOW_PATH} />
          <path className="seasonal-snow-cap" fill={`url(#${gradId})`} d={TOP_CAP_PATH} />
        </svg>
      </div>
      <div className="seasonal-desktop-icicles-left">
        <svg viewBox="0 0 110 30" fill="none" xmlns="http://www.w3.org/2000/svg">
          {LEFT_ICICLES.map((d) => (
            <path key={d} className="seasonal-icicle" d={d} />
          ))}
          <path
            className="seasonal-frost-star is-s1"
            d="M 18 19 L 19.3 22.2 L 22.5 23.5 L 19.3 24.8 L 18 28 L 16.7 24.8 L 13.5 23.5 L 16.7 22.2 Z"
          />
          <circle className="seasonal-micro-flake" cx="44" cy="7" r="2.2" />
          <circle className="seasonal-micro-flake is-f2" cx="88" cy="5" r="1.8" />
        </svg>
      </div>
      <div className="seasonal-desktop-icicles-right">
        <svg viewBox="0 0 110 30" fill="none" xmlns="http://www.w3.org/2000/svg">
          {RIGHT_ICICLES.map((d) => (
            <path key={d} className="seasonal-icicle" d={d} />
          ))}
          <path
            className="seasonal-frost-star is-s2"
            d="M 52 20 L 53.3 23.2 L 56.5 24.5 L 53.3 25.8 L 52 29 L 50.7 25.8 L 47.5 24.5 L 50.7 23.2 Z"
          />
          <circle className="seasonal-micro-flake is-f2" cx="22" cy="6" r="2.0" />
          <circle className="seasonal-micro-flake" cx="66" cy="5" r="1.9" />
        </svg>
      </div>
      <div className="seasonal-desktop-glints">
        <svg viewBox="0 0 1232 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          {TOP_GLINTS.map((star) => (
            <path key={star.d} className={`seasonal-frost-star ${star.cls}`} d={star.d} />
          ))}
        </svg>
      </div>
    </>
  );
}
