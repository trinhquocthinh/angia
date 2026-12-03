import type { AdminScanQuotaView } from '@angia/contracts';
import { formatBillingUsd } from '@src/features/aiBilling/application/formatBillingUsd';
import { requiredCapIncreaseUsd } from '../application/requiredCapIncreaseUsd';

const BILLING = {
  ready: 'Đủ dữ liệu',
  incomplete: 'Thiếu dữ liệu phí',
  stale: 'Dữ liệu phí đã cũ',
  unconfigured: 'Chưa cấu hình nguồn phí',
};
const TILE = 'min-w-0 rounded-xl bg-accent-soft/70 p-3';
const LABEL = 'text-caption text-text-secondary';
const VALUE = 'auth-heading m-0 mt-0.5 text-heading-1 font-semibold text-accent tabular-nums';

// Trần và phí thực đã có ở thẻ "Chi phí AI" nên không lặp lại ở đây.
export function ScanQuotaOverview({ view }: { view: AdminScanQuotaView }) {
  const available = view.availableAdditionalScans;
  return (
    <div className="grid gap-2 text-caption text-text-secondary">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <dl className="m-0 contents">
          <div className={TILE}>
            <dt className={LABEL}>Lượt cam kết còn lại</dt>
            <dd className={VALUE}>{view.committedRemainingScans}</dd>
          </div>
          <div className={TILE}>
            <dt className={LABEL}>Có thể cấp thêm</dt>
            <dd className={available === null ? 'm-0 mt-0.5 text-caption font-semibold' : VALUE}>
              {available ?? 'Chưa xác định'}
            </dd>
          </div>
        </dl>
        <p className="m-0 flex flex-col justify-center gap-1 rounded-xl bg-accent-soft px-3.5 py-3">
          <span className={LABEL}>Đối soát phí</span>
          <span className="text-body font-semibold text-accent">{BILLING[view.billingStatus]}</span>
        </p>
      </div>
      {view.policy && (
        <p className="m-0 text-text-secondary">
          Mặc định {view.policy.trialScans} lượt/gia đình/tháng · dự phòng{' '}
          {view.policy.reserveBasisPoints / 100}% · ước tính{' '}
          {formatBillingUsd(view.policy.estimatedCostPerScanUsd)}/lượt
        </p>
      )}
      {view.billingStatus !== 'ready' && (
        <p role="status" className="m-0 text-text-secondary">
          Cần phí thực đầy đủ và còn mới để máy chủ duyệt cấp lượt. Lượt đã cấp được giữ nguyên.
        </p>
      )}
      {view.overAllocatedScans !== null && view.overAllocatedScans !== '0' && (
        <p role="alert" className="m-0 rounded-xl bg-danger-soft px-3 py-2 text-danger">
          Đang cấp vượt khả năng ngân sách {view.overAllocatedScans} lượt; cần nâng trần tháng thêm khoảng{' '}
          {view.policy
            ? formatBillingUsd(requiredCapIncreaseUsd(view.policy, Number(view.overAllocatedScans)))
            : 'chưa xác định'}
          . Hạn mức đã cấp không tự giảm.
        </p>
      )}
    </div>
  );
}
