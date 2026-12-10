import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CURRENT_SESSION_KEY } from '@src/features/auth/application/useCurrentSession';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { hasOnboardingFlag, markOnboardingFlag } from '../../application/onboardingFlag';
import { buildOnboardingSteps } from '../../domain/buildOnboardingSteps';
import { createGuideTourRepository } from '../../infrastructure/createGuideTourRepository';
import { OnboardingStepItem } from './OnboardingStepItem';

const repository = createGuideTourRepository();

function readSkipLink(familyId: string): boolean {
  try {
    return localStorage.getItem(`angia-onboarding-skip-link:${familyId}`) === '1';
  } catch {
    return false;
  }
}

function saveSkipLink(familyId: string): void {
  try {
    localStorage.setItem(`angia-onboarding-skip-link:${familyId}`, '1');
  } catch {
    // Bỏ qua khi trình duyệt khóa bộ nhớ cục bộ.
  }
}

function completeOnboardingCache(client: ReturnType<typeof useQueryClient>, session: ProfileSession): void {
  markOnboardingFlag(session.account.id);
  client.setQueryData<ProfileSession | null>(CURRENT_SESSION_KEY, (current) =>
    current && current.account.id === session.account.id && current.onboardingCompletedAt === null
      ? { ...current, onboardingCompletedAt: new Date().toISOString() }
      : current,
  );
  void repository.completeOnboarding(session.csrfToken).catch(() => {});
}

function ChecklistHeader({
  completed,
  total,
  onDismiss,
}: {
  completed: number;
  total: number;
  onDismiss: () => void;
}) {
  const progress = Math.round((completed / total) * 100);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption font-semibold text-accent">
            Bắt đầu nhanh · {completed}/{total} bước
          </p>
          <h2 className="auth-heading mt-0.5 text-heading-2 font-semibold text-text-primary">
            Thiết lập sổ tay gia đình của bạn
          </h2>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex min-h-10 cursor-pointer items-center rounded-xl px-3 text-caption font-semibold text-text-secondary hover:bg-accent-soft hover:text-accent"
        >
          Ẩn hướng dẫn
        </button>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container" aria-hidden="true">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
    </>
  );
}

type Props = {
  session: ProfileSession;
  profiles: ProfileListItem[];
  onLinkProfile: (profile: ProfileListItem) => void;
};

// Hướng dẫn khởi đầu 4 bước (Tạo gia đình -> Thêm thành viên -> Liên kết tài khoản -> Đơn thuốc đầu tiên).
export function OnboardingChecklist({ session, profiles, onLinkProfile }: Props) {
  const client = useQueryClient();
  const familyId = session.family?.id ?? '';
  const [dismissed, setDismissed] = useState(
    () => session.onboardingCompletedAt !== null || hasOnboardingFlag(session.account.id),
  );
  const [linkSkipped, setLinkSkipped] = useState(() => (familyId ? readSkipLink(familyId) : false));
  if (session.role !== 'main' || !session.family || dismissed) return null;

  // Loại hồ sơ tự thân (SPEC-064) để nhà mới lập không tự xong bước Thêm/Liên kết thành viên hay trỏ Nhập tay nhầm.
  const ownProfileId = session.account.healthProfileId;
  const memberProfiles = ownProfileId ? profiles.filter((item) => item.id !== ownProfileId) : profiles;

  const state = buildOnboardingSteps({
    hasFamily: true,
    profilesCount: memberProfiles.length,
    hasLinkedMember: memberProfiles.some((item) => item.hasLinkedAccount),
    linkSkipped,
    hasMedicationData: session.hasMedicationData === true,
  });
  if (state.allDone) return null;

  const unlinkedProfile = memberProfiles.find((item) => !item.hasLinkedAccount) ?? null;
  const firstConfirmed = memberProfiles.find((item) => item.consentStatus === 'confirmed') ?? null;
  return (
    <section
      aria-label="Hướng dẫn bắt đầu từng bước"
      className="profile-bento-card flex flex-col gap-4 p-4 sm:p-6"
    >
      <ChecklistHeader
        completed={state.completedCount}
        total={state.totalCount}
        onDismiss={() => {
          setDismissed(true);
          completeOnboardingCache(client, session);
        }}
      />
      <ol className="flex flex-col gap-2.5">
        {state.steps.map((step) => (
          <OnboardingStepItem
            key={step.id}
            step={step}
            current={step.id === state.activeStepId}
            unlinkedProfile={unlinkedProfile}
            firstConfirmed={firstConfirmed}
            onLinkProfile={onLinkProfile}
            onSkipLink={() => {
              if (familyId) saveSkipLink(familyId);
              setLinkSkipped(true);
            }}
          />
        ))}
      </ol>
    </section>
  );
}
