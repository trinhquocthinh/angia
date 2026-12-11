import type { InvitationRole } from '../../application/invitationPorts';

type Props = {
  name: string;
  role: InvitationRole;
  disabled: boolean;
  onChange: (role: InvitationRole) => void;
};

// Chọn quyền khi tạo 1-Link mời (Stitch Màn 4, SPEC-040).
export function InvitationRoleSelector({ name, role, disabled, onChange }: Props) {
  const options: Array<{ value: InvitationRole; label: string }> = [
    { value: 'member', label: `Thành viên (chỉ xem hồ sơ ${name})` },
    { value: 'main', label: 'Người chăm sóc chính (cùng quản lý gia đình)' },
  ];
  return (
    <fieldset disabled={disabled} className="mt-5 space-y-2">
      <legend className="text-caption font-semibold text-text-primary">Chọn quyền khi tham gia</legend>
      {options.map((option) => {
        const selected = role === option.value;
        return (
          <label
            key={option.value}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-full border px-4 py-2.5 text-caption font-semibold transition-colors ${
              selected
                ? 'border-accent bg-accent text-on-accent'
                : 'border-border bg-surface text-text-primary hover:bg-accent-soft'
            }`}
          >
            <input
              type="radio"
              name="profile-link-role"
              value={option.value}
              checked={selected}
              onChange={() => onChange(option.value)}
              className="h-4 w-4 shrink-0 accent-accent"
            />
            <span>{option.label}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
