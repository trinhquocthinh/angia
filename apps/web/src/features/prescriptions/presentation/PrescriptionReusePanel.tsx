import { useState } from 'react';
import type { Prescription } from '@angia/contracts';
import { createDocumentEntriesRepository } from '@src/features/documents/infrastructure/createDocumentEntriesRepository';
import { ReusePrescriptionSheet } from '@src/features/documents/presentation/entries/ReusePrescriptionSheet';
import type { HealthProfile, ProfileSession } from '@src/features/profiles/application/ports';
import { SidePanel } from '@src/shared/ui/SidePanel';
import { usePrescriptionDetail } from '../application/usePrescriptionDetail';
import { createPrescriptionRepository } from '../infrastructure/createPrescriptionRepository';
import { PrescriptionLoadState } from './PrescriptionLoadState';

const entriesRepository = createDocumentEntriesRepository();
const prescriptionRepository = createPrescriptionRepository();

export type PrescriptionReuseTarget =
  { kind: 'prescription'; prescription: Prescription } | { kind: 'id'; prescriptionId: string };

function PrescriptionReuseLoader({
  prescriptionId,
  profile,
  session,
  onClose,
}: {
  prescriptionId: string;
  profile: HealthProfile;
  session: ProfileSession;
  onClose: () => void;
}) {
  const detail = usePrescriptionDetail(prescriptionRepository, session, profile, prescriptionId);
  const [loaded, setLoaded] = useState<Prescription | null>(null);
  // Chốt đơn đã tải để khi invalidateQueries refetch prescriptions, sheet không bị unmount mất thông báo.
  if (!loaded && detail.data?.prescription) setLoaded(detail.data.prescription);
  const resolved = loaded ?? detail.data?.prescription ?? null;

  if (resolved) {
    return (
      <ReusePrescriptionSheet
        key={resolved.id}
        prescription={resolved}
        session={session}
        repository={entriesRepository}
        onClose={onClose}
      />
    );
  }
  return (
    <SidePanel
      titleId="reuse-prescription-title"
      title="Dùng lại đơn này"
      subtitle="Đang tải chi tiết đơn thuốc để tạo đợt mới."
      closeLabel="Đóng Dùng lại đơn"
      pending={false}
      onClose={onClose}
    >
      <div className="px-6 py-5">
        <PrescriptionLoadState
          error={detail.error}
          retry={() => {
            void detail.refetch();
          }}
        />
      </div>
    </SidePanel>
  );
}

export function PrescriptionReusePanel({
  target,
  profile,
  session,
  onClose,
}: {
  target: PrescriptionReuseTarget;
  profile: HealthProfile;
  session: ProfileSession;
  onClose: () => void;
}) {
  if (target.kind === 'prescription') {
    return (
      <ReusePrescriptionSheet
        key={target.prescription.id}
        prescription={target.prescription}
        session={session}
        repository={entriesRepository}
        onClose={onClose}
      />
    );
  }
  return (
    <PrescriptionReuseLoader
      key={target.prescriptionId}
      prescriptionId={target.prescriptionId}
      profile={profile}
      session={session}
      onClose={onClose}
    />
  );
}
