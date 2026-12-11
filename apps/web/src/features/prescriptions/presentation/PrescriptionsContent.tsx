import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileHealthHeader } from '@src/features/measurements/presentation/components/ProfileHealthHeader';
import { usePrescriptionChain } from '../application/usePrescriptionChain';
import { createPrescriptionRepository } from '../infrastructure/createPrescriptionRepository';
import { PrescriptionChain } from './PrescriptionChain';
import { PrescriptionDetailContent } from './PrescriptionDetailContent';
import { PrescriptionLoadState } from './PrescriptionLoadState';
import { PrescriptionReusePanel, type PrescriptionReuseTarget } from './PrescriptionReusePanel';

const repository = createPrescriptionRepository();

function PrescriptionsHeading({ profileId, hasDetail }: { profileId: string; hasDetail: boolean }) {
  return (
    <section className="profile-bento-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
      <div className="min-w-0">
        <h2 className="auth-heading text-heading-2 font-semibold text-accent">Lịch sử đơn thuốc</h2>
        <p className="mt-0.5 text-caption text-text-secondary">
          Các đơn đã lưu theo thứ tự ngày kê, từ trước đến sau.
        </p>
      </div>
      <Link
        to={hasDetail ? '/profiles/$profileId/prescriptions' : '/profiles/$profileId/documents'}
        params={{ profileId }}
        className="inline-flex min-h-btn items-center gap-1.5 rounded-full border border-border bg-bg px-4 text-button-secondary font-semibold text-accent transition-colors hover:bg-accent-soft"
      >
        <span aria-hidden="true">←</span>
        <span>{hasDetail ? 'Về lịch sử đơn thuốc' : 'Về Hồ sơ & Giấy tờ khám'}</span>
      </Link>
    </section>
  );
}

type Props = { profile: ProfileListItem; session: ProfileSession; prescriptionId?: string | undefined };
export function PrescriptionsContent({ profile, session, prescriptionId }: Props) {
  const [reuseTarget, setReuseTarget] = useState<PrescriptionReuseTarget | null>(null);
  const chain = usePrescriptionChain(repository, session, profile);
  const canReuse = session.role === 'main' && profile.consentStatus === 'confirmed';
  const retry = () => {
    void chain.refetch();
  };
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <ProfileHealthHeader profile={profile} session={session} active="medications" />
      <PrescriptionsHeading profileId={profile.id} hasDetail={Boolean(prescriptionId)} />
      {profile.consentStatus !== 'confirmed' ? (
        <p role="alert" className="profile-bento-card p-6 text-body">
          Hồ sơ chưa được đồng ý lưu dữ liệu.
        </p>
      ) : chain.data ? (
        prescriptionId ? (
          <PrescriptionDetailContent
            key={prescriptionId}
            profile={profile}
            session={session}
            prescriptionId={prescriptionId}
            chain={chain.data}
            refreshChain={retry}
            onReuse={
              canReuse ? (prescription) => setReuseTarget({ kind: 'prescription', prescription }) : undefined
            }
          />
        ) : (
          <PrescriptionChain
            data={chain.data}
            profileId={profile.id}
            onReuse={canReuse ? (id) => setReuseTarget({ kind: 'id', prescriptionId: id }) : undefined}
          />
        )
      ) : (
        <PrescriptionLoadState error={chain.error} retry={retry} />
      )}
      {canReuse && reuseTarget && (
        <PrescriptionReusePanel
          target={reuseTarget}
          profile={profile}
          session={session}
          onClose={() => setReuseTarget(null)}
        />
      )}
    </div>
  );
}
