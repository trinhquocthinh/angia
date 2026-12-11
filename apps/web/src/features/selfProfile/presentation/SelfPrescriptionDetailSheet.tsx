import type { ProfileSession } from '@src/features/profiles/application/ports';
import { PrescriptionDetailSheetView } from '@src/features/prescriptions/presentation/PrescriptionDetailSheetView';
import { useSelfQuery } from '../application/useSelfQuery';
import { selfProfileRepository as repository } from './selfProfileRepository';

type Props = {
  session: ProfileSession;
  prescriptionId: string;
  onClose: () => void;
};

// SPEC-042 / BR-005 ngoại lệ 5: thành viên chỉ xem chi tiết đơn đã lưu, ẩn hoàn toàn ảnh gốc và dùng lại đơn.
export function SelfPrescriptionDetailSheet({ session, prescriptionId, onClose }: Props) {
  const detail = useSelfQuery(session, `prescription:${prescriptionId}`, (signal) =>
    repository.prescription(prescriptionId, signal),
  );
  return (
    <PrescriptionDetailSheetView
      prescription={detail.data}
      loading={detail.isPending}
      error={detail.error}
      readOnly
      onRetry={() => void detail.refetch()}
      onClose={onClose}
    />
  );
}
