import type { BodyRegion, BodySide } from '@angia/contracts';
import { bodyRegionIconSrc, shouldMirrorBodyRegionIcon } from '../application/bodyRegionIconSrc';

type Props = {
  region: BodyRegion;
  side?: BodySide;
  size?: number;
};

export function BodyRegionIcon({ region, side, size = 34 }: Props) {
  const mirror = shouldMirrorBodyRegionIcon(side) ? ' -scale-x-100' : '';
  return (
    <img
      src={bodyRegionIconSrc(region)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      aria-hidden="true"
      className={`profile-clay-icon shrink-0 rounded-xl${mirror}`}
      style={{ width: size, height: size }}
    />
  );
}
