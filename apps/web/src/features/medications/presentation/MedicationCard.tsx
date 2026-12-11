import type { CurrentMedicationCourse } from '@angia/contracts';
import type { ReactNode } from 'react';
import { AsNeededDoseDetails } from '@src/features/asNeededDoses/presentation/AsNeededDoseDetails';
import { medicationSourceLabel } from '../application/medicationSourceLabel';
import { remainingDaysLabel } from '../application/remainingDaysLabel';
import { doseLabel } from '../application/doseLabel';

// Thẻ thuốc theo Stitch 446ffb55: nguồn đơn bấm được mở PrescriptionDetailSheet, giữ trung lập (BR-033).
export function MedicationCard({
  course,
  today,
  actions,
  onOpenPrescription,
}: {
  course: CurrentMedicationCourse;
  today: string;
  actions?: ReactNode;
  onOpenPrescription?: ((prescriptionId: string) => void) | undefined;
}) {
  const longTerm = course.endDate === null;
  const dose = doseLabel(course.quantityPerDose, course.doseUnit);
  const sourceLabel = medicationSourceLabel(course);
  const canOpenPrescription =
    course.source === 'prescription' && Boolean(course.prescriptionId) && Boolean(onOpenPrescription);
  return (
    <article className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-bg p-4">
      <div className="min-w-0">
        <h4 className="flex flex-wrap items-center gap-1.5 text-body font-semibold break-words text-text-primary">
          <span className="break-words">{course.name}</span>
          {course.strength && (
            <span className="rounded-lg border border-border bg-surface px-2 py-0.5 text-caption font-semibold text-accent">
              {course.strength}
            </span>
          )}
        </h4>
        {canOpenPrescription ? (
          <button
            type="button"
            onClick={() => onOpenPrescription?.(course.prescriptionId!)}
            className="mt-1.5 inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-2xl bg-accent-soft/70 px-3.5 py-2 text-left text-caption font-semibold break-words text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <span>{sourceLabel}</span>
            <span aria-hidden="true" className="shrink-0">
              →
            </span>
          </button>
        ) : (
          <p className="mt-1.5 inline-block max-w-full rounded-2xl bg-surface-container px-3.5 py-1.5 text-caption font-medium break-words text-text-secondary">
            {sourceLabel}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="max-w-full rounded-xl border border-border bg-surface px-2.5 py-1 text-caption font-semibold break-words text-accent tabular-nums">
          {dose}
        </span>
        <span
          className={`rounded-full px-3 py-0.5 text-caption font-semibold tabular-nums ${longTerm ? 'bg-surface-container text-text-secondary' : 'bg-secondary-container text-on-secondary-container'}`}
        >
          {remainingDaysLabel(course.endDate, today)}
        </span>
      </div>
      <AsNeededDoseDetails course={course} />
      {actions}
    </article>
  );
}
