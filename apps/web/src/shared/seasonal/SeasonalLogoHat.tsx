import { useChristmasSeason } from './useChristmasSeason';

const LOGO_HAT_SRC = '/images/seasonal/noel/logo-hat.svg';

type Props = {
  /** Ghi đè trạng thái hiển thị; bỏ trống để tự bật theo mùa Noel giờ Việt Nam. */
  active?: boolean | undefined;
  className?: string | undefined;
};

/** Mũ Noel nhỏ đặt chéo ở góc trên phải logo (khung bọc ngoài tự đặt position: relative). */
export function SeasonalLogoHat({ active, className }: Props = {}) {
  const isSeason = useChristmasSeason();
  if (!(active ?? isSeason)) return null;

  const classes = [
    'pointer-events-none absolute -top-[18%] -right-[16%] w-[54%] max-w-none rotate-[12deg] select-none',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return <img src={LOGO_HAT_SRC} alt="" aria-hidden="true" decoding="async" className={classes} />;
}
