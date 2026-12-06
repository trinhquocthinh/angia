import type { CSSProperties } from 'react';
import { SeasonalSnowFlakeSvg } from './SeasonalSnowFlakeSvg';
import type { FallingFlakeConfig, SettlingFlakeConfig } from './seasonalSnowFlakes';
import './seasonal-snow-flakes.css';

type SnowCssVars = CSSProperties & Record<`--seasonal-${string}`, string>;

type Props =
  | { className: string; flakes: readonly FallingFlakeConfig[]; settle?: false | undefined }
  | { className: string; flakes: readonly SettlingFlakeConfig[]; settle: true };

/** Lớp hiển thị danh sách bông tuyết rơi hoặc đọng lại trên viền tuyết. */
export function SeasonalSnowFlakeLayer(props: Props) {
  return (
    <div className={props.className}>
      {props.flakes.map((flake, index) => {
        const startY = 'startY' in flake ? flake.startY : -18;
        const settleVars = props.settle
          ? {
              '--seasonal-mid-y': `${startY + (flake as SettlingFlakeConfig).dist * 0.22}px`,
              '--seasonal-end-y': `${startY + (flake as SettlingFlakeConfig).dist}px`,
              '--seasonal-fade-y': `${startY + (flake as SettlingFlakeConfig).dist + 2}px`,
            }
          : { '--seasonal-end-y': `${(flake as FallingFlakeConfig).endY}px` };

        const fallStyle: SnowCssVars = {
          left: `${flake.x}%`,
          '--seasonal-start-y': `${startY}px`,
          '--seasonal-op': String(flake.op),
          animationDuration: `${flake.dur}s`,
          animationDelay: `${flake.delay}s`,
          ...settleVars,
        };

        const swayStyle: SnowCssVars = {
          '--seasonal-size': `${flake.size}px`,
          '--seasonal-sway': `${flake.sway}px`,
          '--seasonal-rot': `${flake.rot}deg`,
          animationDuration: `${props.settle ? flake.dur : (flake as FallingFlakeConfig).swayDur}s`,
          animationDelay: `${props.settle ? flake.delay : (flake as FallingFlakeConfig).swayDelay}s`,
        };

        return (
          <span
            key={index}
            className={props.settle ? 'seasonal-flake-fall is-settle' : 'seasonal-flake-fall'}
            style={fallStyle}
          >
            <span className={`seasonal-flake-sway tone-${flake.tone}`} style={swayStyle}>
              <SeasonalSnowFlakeSvg kind={flake.kind} />
            </span>
          </span>
        );
      })}
    </div>
  );
}
