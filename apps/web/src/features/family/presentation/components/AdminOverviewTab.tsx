import type { useAdminScanQuota } from '@src/features/scanQuota/application/useAdminScanQuota';
import { ScanQuotaCard } from '@src/features/scanQuota/presentation/ScanQuotaCard';
import type { useAiBilling } from '@src/features/aiBilling/application/useAiBilling';
import { AiBillingCard } from '@src/features/aiBilling/presentation/AiBillingCard';
import type { useAiRouting } from '@src/features/aiRouting/application/useAiRouting';
import { AiRoutingCard } from '@src/features/aiRouting/presentation/AiRoutingCard';
import type { useAiBudget } from '../../application/useAiBudget';
import { AiBudgetCard } from './AiBudgetCard';

type AdminOverviewTabProps = {
  aiBudget: ReturnType<typeof useAiBudget>;
  aiBilling: ReturnType<typeof useAiBilling>;
  aiRouting: ReturnType<typeof useAiRouting>;
  scanQuota: ReturnType<typeof useAdminScanQuota>;
  updatedByName: string | null;
  currentAccountId: string;
};

export function AdminOverviewTab({
  aiBudget,
  aiBilling,
  aiRouting,
  scanQuota,
  updatedByName,
  currentAccountId,
}: AdminOverviewTabProps) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section aria-label="Tài nguyên AI" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <AiBudgetCard {...aiBudget} billing={aiBilling} />
        <AiBillingCard state={aiBilling} />
        <div className="min-w-0 md:col-span-2 lg:col-span-1">
          <AiRoutingCard key={currentAccountId} state={aiRouting} updatedByName={updatedByName} />
        </div>
      </section>
      <ScanQuotaCard key={currentAccountId} state={scanQuota} />
    </div>
  );
}
