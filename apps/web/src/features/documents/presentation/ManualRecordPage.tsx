import { useCourseConflictPrompt } from '@src/features/medications/application/useCourseConflictPrompt';
import { CourseConflictNotice } from '@src/features/medications/presentation/CourseConflictNotice';
import { LazyPostSaveReminderSheet } from '@src/features/reminders/presentation/postSave/LazyPostSaveReminderSheet';
import type { components } from '@src/shared/api/schema.gen';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { useProfileSessionRecovery } from '@src/features/profiles/application/useProfileSessionRecovery';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { ProfileFrame } from '@src/features/profiles/presentation/components/ProfileFrame';
import { RecipientNotice } from '@src/features/profiles/presentation/components/RecipientNotice';
import '@src/features/profiles/presentation/profiles.css';
import './documents-bento.css';
import type { ApproveDocumentRequest } from '../application/reviewPorts';
import { ReviewRequestError } from '../application/ReviewRequestError';
import { useDuplicatePrompt } from '../application/useDuplicatePrompt';
import { useCreateManualRecords } from '../application/useReviewWorkspace';
import { createReviewRepository } from '../infrastructure/createReviewRepository';
import {
  readGlucoseUnitPreference,
  writeGlucoseUnitPreference,
} from '../infrastructure/glucoseUnitPreference';
import { DuplicateNotice } from './components/DuplicateNotice';
import { ManualRecordContent } from './components/ManualRecordContent';
import { ReviewLoading } from './components/ReviewLoading';

const profilesRepository = createProfilesRepository();
const reviewRepository = createReviewRepository();
type SavedPrescriptionItems = NonNullable<components['schemas']['Prescription']>['items'];
const hasDailySlot = (items?: SavedPrescriptionItems | null): items is SavedPrescriptionItems =>
  Boolean(items?.some((item) => item.slots.some((slot) => slot !== 'as_needed')));

type Props = {
  profileId: string;
  initialType?: 'prescription' | undefined;
};

function saveRememberedGlucoseUnit(
  familyId: string,
  profileId: string,
  request: ApproveDocumentRequest,
): void {
  if (
    request.type === 'device_reading' &&
    request.data.kind === 'glucose' &&
    (request.data.glucoseUnit === 'mmol/L' || request.data.glucoseUnit === 'mg/dL')
  ) {
    writeGlucoseUnitPreference(familyId, profileId, request.data.glucoseUnit);
  }
}

function ManualRecordNotices({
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
        <CourseConflictNotice
          key={JSON.stringify(coursesPrompt)}
          prompt={coursesPrompt}
          pending={pending}
          onSubmit={onSubmit}
          onCancel={onCancelConflict}
        />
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

function useManualSubmission(
  session: components['schemas']['MeContextResponse'] | null | undefined,
  profileId: string,
) {
  const [reminderItems, setReminderItems] = useState<SavedPrescriptionItems | null>(null);
  const create = useCreateManualRecords(reviewRepository, session, profileId);
  const familyId = session?.family?.id ?? '';
  const save = (request: ApproveDocumentRequest) =>
    create.mutate(request, {
      onSuccess: (result) => {
        saveRememberedGlucoseUnit(familyId, profileId, request);
        const items = result?.prescription?.items;
        if (hasDailySlot(items)) setReminderItems(items);
      },
    });
  const courses = useCourseConflictPrompt(
    save,
    create.error instanceof ReviewRequestError ? create.error : null,
  );
  const duplicate = useDuplicatePrompt(courses.submit, courses.formError);
  return { create, courses, duplicate, reminderItems, clearReminder: () => setReminderItems(null) };
}

// `/profiles/:id/manual` (SPEC-011): nhập số đo, đơn thuốc hoặc phiếu xét nghiệm không kèm ảnh.
export function ManualRecordPage({ profileId, initialType }: Props) {
  const navigate = useNavigate();
  const session = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(profilesRepository, session.data);
  const { create, courses, duplicate, reminderItems, clearReminder } = useManualSubmission(
    session.data,
    profileId,
  );
  useProfileSessionRecovery(workspace.profiles.error);
  if (!session.data) return null;
  const main = session.data.role === 'main';
  const profiles = workspace.profiles.data ?? [];
  const activeProfile = profiles.find((item) => item.id === profileId) ?? null;
  const familyId = session.data.family?.id ?? '';
  return (
    <ProfileFrame session={session.data} profiles={main ? profiles : []} logout={workspace.logout}>
      {!main ? (
        <RecipientNotice />
      ) : workspace.profiles.isPending ? (
        <ReviewLoading />
      ) : (
        <>
          <ManualRecordContent
            initialType={initialType}
            defaultGlucoseUnit={main ? readGlucoseUnitPreference(familyId, profileId) : ''}
            profile={activeProfile}
            saved={create.isSuccess}
            pending={create.isPending}
            error={duplicate.formError}
            formDisabled={create.isPending || Boolean(courses.prompt)}
            onSubmit={duplicate.submit}
            notice={
              <ManualRecordNotices
                coursesPrompt={courses.prompt}
                duplicatePrompt={duplicate.prompt}
                pending={create.isPending}
                onSubmit={duplicate.submit}
                onCancelConflict={() => create.reset()}
              />
            }
            onAgain={() => (clearReminder(), create.reset())}
            onBack={() => void navigate({ to: '/profiles/$profileId', params: { profileId } })}
          />
          <LazyPostSaveReminderSheet
            profile={activeProfile}
            session={session.data}
            items={reminderItems}
            onDone={clearReminder}
          />
        </>
      )}
    </ProfileFrame>
  );
}
