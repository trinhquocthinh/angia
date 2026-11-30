import type { BodyLocation } from '../../application/regionFromNodeName';
import { describeBodyLocation } from '../BodyMap2D/describeBodyLocation';
import { BodyRegionIcon } from '../BodyRegionIcon';

type RegionListOptionProps = {
  location: BodyLocation;
  name: string;
  checked: boolean;
  onSelect: (location: BodyLocation) => void;
};

export function RegionListOption({ location, name, checked, onSelect }: RegionListOptionProps) {
  const label = describeBodyLocation(location);
  return (
    <label
      className={`flex min-h-btn cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2 text-body transition-colors ${checked ? 'border-accent bg-accent-soft font-semibold text-accent shadow-2xs' : 'border-border/45 bg-surface text-text-primary hover:border-accent/45 hover:bg-accent-soft/45'}`}
    >
      <input
        type="radio"
        name={name}
        value={`${location.region}/${location.side}`}
        aria-label={label}
        checked={checked}
        onChange={() => onSelect(location)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onSelect(location);
          }
        }}
        className="size-5 shrink-0 accent-accent focus:outline-2 focus:outline-offset-2 focus:outline-accent"
      />
      <BodyRegionIcon region={location.region} side={location.side} size={28} />
      <span>{label}</span>
    </label>
  );
}
