import { useCourseConflictPrompt } from '@src/features/medications/application/useCourseConflictPrompt';
import { CourseConflictNotice } from '@src/features/medications/presentation/CourseConflictNotice';
import { useNavigate } from '@tanstack/react-router';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { useProfileSessionRecovery } from '@src/features/profiles/application/useProfileSessionRecovery';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { ProfileFrame } from '@src/features/profiles/presentation/components/ProfileFrame';
import { RecipientNotice } from '@src/features/profiles/presentation/components/RecipientNotice';
import '@src/features/profiles/presentation/profiles.css';
import './documents-bento.css';
import { ReviewRequestError } from '../application/ReviewRequestError';
import { useDuplicatePrompt } from '../application/useDuplicatePrompt';
import { useCreateManualRecords } from '../application/useReviewWorkspace';
import { createReviewRepository } from '../infrastructure/createReviewRepository';
import { DuplicateNotice } from './components/DuplicateNotice';
import { ManualRecordContent } from './components/ManualRecordContent';
import { ReviewLoading } from './components/ReviewLoading';

const profilesRepository = createProfilesRepository();
const reviewRepository = createReviewRepository();

type Props = {
  profileId: string;
  initialType?: 'prescription' | undefined;
};

// `/profiles/:id/manual` (SPEC-011): nhập số đo, đơn thuốc hoặc phiếu xét nghiệm không kèm ảnh.
export function ManualRecordPage({ profileId, initialType }: Props) {
  const navigate = useNavigate();
  const session = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(profilesRepository, session.data);
  const create = useCreateManualRecords(reviewRepository, session.data, profileId);
  const error = create.error instanceof ReviewRequestError ? create.error : null;
  const courses = useCourseConflictPrompt((request) => create.mutate(request), error);
  const duplicate = useDuplicatePrompt(courses.submit, courses.formError);
  useProfileSessionRecovery(workspace.profiles.error);
  if (!session.data) return null;
  const main = session.data.role === 'main';
  const profiles = workspace.profiles.data ?? [];
  return (
    <ProfileFrame session={session.data} profiles={main ? profiles : []} logout={workspace.logout}>
      {!main ? (
        <RecipientNotice />
      ) : workspace.profiles.isPending ? (
        <ReviewLoading />
      ) : (
        <ManualRecordContent
          initialType={initialType}
          profile={profiles.find((item) => item.id === profileId) ?? null}
          saved={create.isSuccess}
          pending={create.isPending}
          error={duplicate.formError}
          formDisabled={create.isPending || Boolean(courses.prompt)}
          onSubmit={duplicate.submit}
          notice={
            <>
              {courses.prompt && (
                <CourseConflictNotice
                  key={JSON.stringify(courses.prompt)}
                  prompt={courses.prompt}
                  pending={create.isPending}
                  onSubmit={duplicate.submit}
                  onCancel={() => create.reset()}
                />
              )}
              {duplicate.prompt && (
                <DuplicateNotice
                  duplicate={duplicate.prompt.record}
                  type={duplicate.prompt.type}
                  pending={create.isPending}
                  onConfirm={() => duplicate.submit(duplicate.prompt!.request)}
                />
              )}
            </>
          }
          onAgain={() => create.reset()}
          onBack={() => void navigate({ to: '/profiles/$profileId', params: { profileId } })}
        />
      )}
    </ProfileFrame>
  );
}
