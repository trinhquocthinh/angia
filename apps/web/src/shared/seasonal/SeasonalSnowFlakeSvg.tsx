import type { FlakeKind } from './seasonalSnowFlakes';

const STAR_ARM_PATH = 'M12 2.7V21.3 M10.1 6.1L12 8.1L13.9 6.1 M10.1 17.9L12 15.9L13.9 17.9';
const DENDRITE_ARM_PATH = 'M12 2.1V21.9 M9.1 5.0L12 7.6L14.9 5.0 M9.1 19.0L12 16.4L14.9 19.0';
const ARM_ROTATIONS = [0, 60, 120] as const;

/** Hình SVG inline cho tinh thể tuyết 6 cánh và chấm tròn băng tinh. */
export function SeasonalSnowFlakeSvg({ kind }: { kind: FlakeKind }) {
  if (kind === 'dot') {
    return (
      <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle className="seasonal-dot-shadow" cx="8" cy="8.9" r="5.3" />
        <circle className="seasonal-dot-halo" cx="8" cy="8" r="6.1" />
        <circle className="seasonal-dot-body" cx="8" cy="8" r="4.9" />
        <circle className="seasonal-dot-glint" cx="6.4" cy="6.2" r="1.45" />
      </svg>
    );
  }

  const armPath = kind === 'star' ? STAR_ARM_PATH : DENDRITE_ARM_PATH;
  const centerRadius = kind === 'star' ? 2.0 : 1.75;
  const layers = ['seasonal-flake-shadow', 'seasonal-flake-halo', 'seasonal-flake-stroke'] as const;

  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      {layers.map((layerClass) => (
        <g key={layerClass} className={layerClass}>
          {ARM_ROTATIONS.map((angle) => (
            <path key={angle} d={armPath} transform={angle === 0 ? undefined : `rotate(${angle} 12 12)`} />
          ))}
        </g>
      ))}
      <circle className="seasonal-flake-center" cx="12" cy="12" r={centerRadius} />
    </svg>
  );
}
