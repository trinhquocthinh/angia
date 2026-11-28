import type { ProfileListItem } from '../../application/ports';

const basisBadge = {
  self: { label: 'Chính thức', className: 'bg-surface-container text-text-secondary' },
  guardian: { label: 'Phụ thuộc', className: 'bg-surface-container-high text-text-secondary' },
};

// Nhãn căn cứ đồng thuận: người thân tự đồng ý (chính thức) hay người giám hộ đồng ý thay (phụ thuộc).
export function ProfileBasisBadge({ basis }: { basis: ProfileListItem['consentBasis'] }) {
  if (!basis) return null;
  const badge = basisBadge[basis];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-caption font-medium ${badge.className}`}
    >
      {badge.label}
    </span>
  );
}
