import { useFamilyUsage } from '@src/features/documents/application/useFamilyUsage';
import { createFamilyUsageRepository } from '@src/features/documents/infrastructure/createFamilyUsageRepository';
import { UploadUsageCards } from '@src/features/documents/presentation/components/UploadUsageCards';
import { useFamilyScanQuota } from '@src/features/scanQuota/application/useFamilyScanQuota';
import { createScanQuotaRepository } from '@src/features/scanQuota/infrastructure/createScanQuotaRepository';
import type { ProfileSession } from '../../application/ports';

const usageRepository = createFamilyUsageRepository();
const scanQuotaRepository = createScanQuotaRepository();

// Hạn mức sử dụng của gia đình đặt trên trang Hồ sơ gia đình, mặc định thu gọn để giữ gọn màn hình.
export function HomeFamilyUsageSection({ session }: { session: ProfileSession }) {
  const usage = useFamilyUsage(usageRepository, session.role === 'main');
  const scanQuota = useFamilyScanQuota(scanQuotaRepository, session.account.id, session.family?.id ?? null);
  return <UploadUsageCards usage={usage.data ?? null} scanQuota={scanQuota} collapsible />;
}
