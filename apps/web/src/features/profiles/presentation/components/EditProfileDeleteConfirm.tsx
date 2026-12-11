import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import type { HealthProfile, ProfilesRepository, ProfileSession } from '../../application/ports';
import { useDeleteProfile } from '../../application/useDeleteProfile';
import { DeleteProfileForm } from './DeleteProfileForm';

type Props = {
  profile: HealthProfile;
  repository: ProfilesRepository;
  session: ProfileSession;
  onPendingChange: (pending: boolean) => void;
  onClose: () => void;
  onCancel: () => void;
};

export function EditProfileDeleteConfirm({
  profile,
  repository,
  session,
  onPendingChange,
  onClose,
  onCancel,
}: Props) {
  const navigate = useNavigate();
  const [confirmName, setConfirmName] = useState('');
  const deletion = useDeleteProfile(repository, session);

  const handleSubmit = () => {
    onPendingChange(true);
    void deletion
      .submit(profile, confirmName)
      .then((outcome) => {
        if (outcome !== 'deleted') return;
        onClose();
        void navigate({ to: '/profiles', replace: true });
      })
      .finally(() => onPendingChange(false));
  };

  return (
    <DeleteProfileForm
      name={profile.displayName}
      value={confirmName}
      pending={deletion.pending}
      mismatch={deletion.mismatch}
      failure={deletion.error?.message ?? null}
      onChange={(next) => {
        setConfirmName(next);
        deletion.reset();
      }}
      onSubmit={handleSubmit}
      onCancel={() => {
        if (!deletion.pending) {
          deletion.reset();
          onCancel();
        }
      }}
    />
  );
}
