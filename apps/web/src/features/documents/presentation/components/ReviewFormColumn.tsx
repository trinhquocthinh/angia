import { useNavigate } from '@tanstack/react-router';
import { lazy, Suspense, useState } from 'react';
import { useCourseConflictPrompt } from '@src/features/medications/application/useCourseConflictPrompt';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { LazyPostSaveReminderSheet } from '@src/features/reminders/presentation/postSave/LazyPostSaveReminderSheet';
import type { components } from '@src/shared/api/schema.gen';
import type { ApproveDocumentRequest, ReviewRepository } from '../../application/reviewPorts';
import { ReviewRequestError } from '../../application/ReviewRequestError';
import { useDuplicatePrompt } from '../../application/useDuplicatePrompt';
import { useApproveDocument } from '../../application/useReviewWorkspace';
import { DeleteDocumentControl } from './DeleteDocumentControl';
import { DuplicateNotice } from './DuplicateNotice';
import { ReviewDetailBody } from './ReviewDetailBody';

const LazyCourseConflictNotice = lazy(() =>
  import('@src/features/medications/presentation/CourseConflictNotice').then((module) => ({
    default: module.CourseConflictNotice,
  })),
);

type DocumentReview = components['schemas']['DocumentReview'];
type SavedPrescriptionItems = NonNullable<components['schemas']['Prescription']>['items'];
type ReviewFormColumnProps = DocumentReview & {
  repository: ReviewRepository;
  session: components['schemas']['MeContextResponse'];
  profile?: ProfileListItem | null;
  onDone: () => void;
};

const hasDailySlot = (items?: SavedPrescriptionItems | null): items is SavedPrescriptionItems =>
  Boolean(items?.some((item) => item.slots.some((slot) => slot !== 'as_needed')));

function ReviewFormNotices({
  coursesPrompt,
  duplicatePrompt,
  pending,
  onSubmit,
  onCancelConflict,
}: {
  coursesPrompt: ReturnType<typeof useCourseConflictPrompt>['prompt'];
  duplicatePrompt: ReturnType<typeof useDuplicatePrompt>['prompt'];
  pending: boolean;
  onSubmit: (request: ApproveDocumentRequest) => void;
  onCancelConflict: () => void;
}) {
  return (
    <>
      {coursesPrompt && (
        <Suspense fallback={null}>
          <LazyCourseConflictNotice
            key={JSON.stringify(coursesPrompt)}
            prompt={coursesPrompt}
            pending={pending}
            onSubmit={onSubmit}
            onCancel={onCancelConflict}
          />
        </Suspense>
      )}
      {duplicatePrompt && (
        <DuplicateNotice
          duplicate={duplicatePrompt.record}
          type={duplicatePrompt.type}
          pending={pending}
          onConfirm={() => onSubmit(duplicatePrompt.request)}
        />
      )}
    </>
  );
}

// Cột form đối soát: lưu (nghi trùng thì hỏi "Vẫn lưu bản này" — SPEC-012), nhắc cài lịch nếu thiếu rồi sang chứng từ kế.
export function ReviewFormColumn({
  repository,
  session,
  profile = null,
  document,
  extraction,
  onDone,
}: ReviewFormColumnProps) {
  const navigate = useNavigate();
  const [reminderItems, setReminderItems] = useState<SavedPrescriptionItems | null>(null);
  const approve = useApproveDocument(repository, session, document.id);
  const save = (request: ApproveDocumentRequest) =>
    approve.mutate(request, {
      onSuccess: (result) => {
        const items = result?.prescription?.items;
        if (session.role === 'main' && profile && hasDailySlot(items)) setReminderItems(items);
        else onDone();
      },
    });
  const courses = useCourseConflictPrompt(
    save,
    approve.error instanceof ReviewRequestError ? approve.error : null,
  );
  const duplicate = useDuplicatePrompt(courses.submit, courses.formError);
  const locked = approve.isPending || Boolean(courses.prompt) || Boolean(reminderItems);
  return (
    <div className="flex flex-col gap-4">
      <fieldset disabled={locked} className="min-w-0 border-0 p-0">
        <ReviewDetailBody
          document={document}
          extraction={extraction}
          pending={approve.isPending}
          error={duplicate.formError}
          onSubmit={duplicate.submit}
        />
      </fieldset>
      <ReviewFormNotices
        coursesPrompt={courses.prompt}
        duplicatePrompt={duplicate.prompt}
        pending={approve.isPending}
        onSubmit={duplicate.submit}
        onCancelConflict={() => approve.reset()}
      />
      <DeleteDocumentControl
        repository={repository}
        session={session}
        documentId={document.id}
        profileId={document.healthProfileId}
        disabled={locked}
        onDeleted={() => void navigate({ to: '/review', state: { deletedDocument: true } })}
      />
      <LazyPostSaveReminderSheet
        profile={profile}
        session={session}
        items={reminderItems}
        onDone={() => (setReminderItems(null), onDone())}
      />
    </div>
  );
}
