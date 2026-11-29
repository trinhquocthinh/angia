import type { LabGroupId } from './labCatalog';

const LAB_GROUP_ICONS: Record<LabGroupId, string> = {
  glucose: '/images/lab-groups/glucose.svg',
  kidney: '/images/lab-groups/kidney.svg',
  liver: '/images/lab-groups/liver.svg',
  lipid: '/images/lab-groups/lipid.svg',
  blood: '/images/lab-groups/blood.svg',
  urine: '/images/lab-groups/urine.svg',
  cardiac: '/images/lab-groups/cardiac.svg',
  electrolyte: '/images/lab-groups/electrolyte.svg',
  thyroid: '/images/lab-groups/thyroid.svg',
  other: '/images/lab-groups/other.svg',
};

/** Trả về đường dẫn icon 3D tương ứng với từng nhóm xét nghiệm. */
export function labGroupIconSrc(id: LabGroupId): string {
  return LAB_GROUP_ICONS[id];
}
