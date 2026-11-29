import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { Button } from '@src/shared/ui/button/Button';

type Props = {
  profiles: { id: string; displayName: string }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function ProfileSwitcher({ profiles, selectedId, onSelect }: Props) {
  return (
    <div role="group" aria-label="Chọn hồ sơ" className="today-profile-rail">
      {profiles.map((profile) => {
        const active = selectedId === profile.id;
        return (
          <Button
            key={profile.id}
            variant={active ? 'primary' : 'secondary'}
            className={`today-switcher-pill ${active ? 'today-switcher-pill-active' : 'today-switcher-pill-idle'}`}
            aria-pressed={active}
            onClick={() => onSelect(profile.id)}
          >
            <span className="today-switcher-avatar" aria-hidden="true">
              {active ? <AdminIcon name="check" size={14} /> : profile.displayName.trim().slice(0, 1)}
            </span>
            <span className="truncate">{profile.displayName}</span>
          </Button>
        );
      })}
    </div>
  );
}
