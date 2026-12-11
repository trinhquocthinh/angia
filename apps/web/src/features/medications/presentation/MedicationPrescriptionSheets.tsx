import { lazy, Suspense } from 'react';
import type { Prescription } from '@angia/contracts';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';

const PrescriptionDetailSheet = lazy(() =>
  import('@src/features/prescriptions/presentation/PrescriptionDetailSheet').then((module) => ({
    default: module.PrescriptionDetailSheet,
  })),
);
const PrescriptionReusePanel = lazy(() =>
  import('@src/features/prescriptions/presentation/PrescriptionReusePanel').then((module) => ({
    default: module.PrescriptionReusePanel,
  })),
);

type Props = {
  profile: ProfileListItem;
  session: ProfileSession;
  prescriptionId: string | null;
  reusing: Prescription | null;
  onCloseDetail: () => void;
  onStartReuse: (prescription: Prescription) => void;
  onCloseReuse: () => void;
};

export function MedicationPrescriptionSheets({
  profile,
  session,
  prescriptionId,
  reusing,
  onCloseDetail,
  onStartReuse,
  onCloseReuse,
}: Props) {
  if (!prescriptionId && !reusing) return null;
  return (
    <Suspense fallback={null}>
      {prescriptionId && !reusing && (
        <PrescriptionDetailSheet
          key={prescriptionId}
          profile={profile}
          session={session}
          prescriptionId={prescriptionId}
          onReuse={onStartReuse}
          onClose={onCloseDetail}
        />
      )}
      {reusing && (
        <PrescriptionReusePanel
          target={{ kind: 'prescription', prescription: reusing }}
          profile={profile}
          session={session}
          onClose={onCloseReuse}
        />
      )}
    </Suspense>
  );
}
