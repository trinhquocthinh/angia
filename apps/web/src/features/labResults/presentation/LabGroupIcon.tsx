import type { LabGroupId } from '../application/labCatalog';
import { labGroupIconSrc } from '../application/labGroupIconSrc';

export function LabGroupIcon({ groupId, size = 32 }: { groupId: LabGroupId; size?: number }) {
  return (
    <img
      src={labGroupIconSrc(groupId)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      aria-hidden="true"
      className="profile-clay-icon shrink-0 rounded-xl"
      style={{ width: size, height: size }}
    />
  );
}
