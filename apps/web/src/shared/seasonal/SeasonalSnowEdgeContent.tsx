import { SeasonalBottomNavSnowDecor } from './SeasonalBottomNavSnowDecor';
import { SeasonalHeaderSnowDecor } from './SeasonalHeaderSnowDecor';
import { SeasonalSnowFlakeLayer } from './SeasonalSnowFlakeLayer';
import {
  DESKTOP_FALLING_FLAKES,
  DESKTOP_SETTLING_FLAKES,
  MOBILE_FALLING_FLAKES,
  MOBILE_SETTLING_FLAKES,
} from './seasonalSnowFlakes';
import './seasonal-snow-edge.css';

type Props = { variant: 'header' | 'bottom-nav' };

/** Viền tuyết đọng, nhũ băng góc và tuyết rơi xanh băng mùa Noel (Mẫu 5) cho header desktop và menu dưới. */
export function SeasonalSnowEdgeContent({ variant }: Props) {
  if (variant === 'header') {
    return (
      <div className="seasonal-snow-edge seasonal-snow-edge-header" aria-hidden="true">
        <SeasonalSnowFlakeLayer
          className="seasonal-snow-layer seasonal-desktop-region-fall"
          flakes={DESKTOP_FALLING_FLAKES}
        />
        <SeasonalSnowFlakeLayer
          className="seasonal-snow-layer seasonal-desktop-settle"
          flakes={DESKTOP_SETTLING_FLAKES}
          settle
        />
        <SeasonalHeaderSnowDecor />
      </div>
    );
  }

  return (
    <div className="seasonal-snow-edge seasonal-snow-edge-bottom-nav" aria-hidden="true">
      <SeasonalSnowFlakeLayer
        className="seasonal-snow-layer seasonal-mobile-nav-fall"
        flakes={MOBILE_FALLING_FLAKES}
      />
      <SeasonalSnowFlakeLayer
        className="seasonal-snow-layer seasonal-mobile-settle"
        flakes={MOBILE_SETTLING_FLAKES}
        settle
      />
      <SeasonalBottomNavSnowDecor />
    </div>
  );
}
