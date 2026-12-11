import type { Prescription } from '@angia/contracts';
import type { HealthProfile, ProfileSession } from '@src/features/profiles/application/ports';
import { usePrescriptionDetail } from '../application/usePrescriptionDetail';
import { createPrescriptionRepository } from '../infrastructure/createPrescriptionRepository';
import { PrescriptionDetailSheetView } from './PrescriptionDetailSheetView';

const repository = createPrescriptionRepository();

type Props = {
  profile: HealthProfile;
  session: ProfileSession;
  prescriptionId: string;
  onReuse?: ((prescription: Prescription) => void) | undefined;
  onClose: () => void;
};

export function PrescriptionDetailSheet({ profile, session, prescriptionId, onReuse, onClose }: Props) {
  const detail = usePrescriptionDetail(repository, session, profile, prescriptionId);
  return (
    <PrescriptionDetailSheetView
      prescription={detail.data?.prescription}
      loading={detail.isPending}
      error={detail.error}
      readOnly={false}
      onRetry={() => void detail.refetch()}
      onReuse={onReuse}
      onClose={onClose}
    />
  );
}
