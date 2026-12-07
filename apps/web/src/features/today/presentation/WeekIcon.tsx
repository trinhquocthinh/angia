type WeekMaskIconName =
  | 'chevron-left'
  | 'chevron-right'
  | 'empty-day'
  | 'check'
  | 'node-dot'
  | 'slot-morning'
  | 'slot-noon'
  | 'slot-evening'
  | 'empty-clock'
  | 'settings';

export type WeekIconName = WeekMaskIconName | 'empty-calendar';

export function WeekIcon({
  name,
  size = 18,
  className = '',
}: {
  name: WeekIconName;
  size?: number;
  className?: string;
}) {
  const path = `/images/household/stitch/week-${name}.svg`;
  if (name === 'empty-calendar') {
    return <img src={path} alt="" width={size} height={size} aria-hidden="true" className={className} />;
  }
  const source = `url('${path}')`;
  const classes = className ? `week-mask-icon ${className}` : 'week-mask-icon';
  return (
    <span
      className={classes}
      aria-hidden="true"
      style={{ width: size, height: size, maskImage: source, WebkitMaskImage: source }}
    />
  );
}
