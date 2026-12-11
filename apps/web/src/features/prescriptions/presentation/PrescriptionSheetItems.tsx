import type { Prescription } from '@angia/contracts';
import { doseSlotLabel } from '@src/features/documents/application/doseSlots';
import { doseLabel } from '@src/features/medications/application/doseLabel';

function itemSubtitle(item: Prescription['items'][number]): string {
  const slots = item.slots.length ? item.slots.map(doseSlotLabel).join(', ') : null;
  const dose = doseLabel(item.quantityPerDose, item.doseUnit);
  const duration = item.longTerm
    ? 'Dài hạn'
    : item.durationDays !== null
      ? `${item.durationDays} ngày`
      : null;
  return [slots, dose, duration].filter(Boolean).join(' · ');
}

export function PrescriptionSheetItems({ items }: { items: Prescription['items'] }) {
  return (
    <section aria-label="Danh sách thuốc trong đơn" className="flex min-w-0 flex-col gap-3">
      <h3 className="text-body font-semibold text-text-primary">
        Danh sách thuốc trong đơn ({items.length} thuốc)
      </h3>
      <ol className="flex min-w-0 flex-col gap-2.5">
        {items.map((item, index) => (
          <li
            key={`${item.id}:${index}`}
            className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-surface p-3.5 break-words"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-caption font-semibold text-accent tabular-nums"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold text-text-primary">
                {item.name}
                {item.strength ? ` · ${item.strength}` : ''}
              </p>
              <p className="mt-0.5 text-caption text-text-secondary tabular-nums">{itemSubtitle(item)}</p>
              {item.note && (
                <p className="mt-1.5 rounded-xl bg-bg px-2.5 py-1.5 text-caption whitespace-pre-wrap text-text-secondary">
                  Ghi chú: {item.note}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
