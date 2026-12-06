import type { ProfileFormStep } from '../useProfileForm';
import { ProfileFormStepper } from './ProfileFormStepper';

type Props = {
  titleId: string;
  step: ProfileFormStep;
  familyName?: string | undefined;
  showStepper: boolean;
  pending: boolean;
  onClose: () => void;
};

// Đầu hộp thoại tạo hồ sơ theo mockup Form B: icon tile, nút đóng, tiêu đề Newsreader và thanh tiến trình.
export function NewProfileHeader({ titleId, step, familyName, showStepper, pending, onClose }: Props) {
  const title = step === 1 ? 'Tạo hồ sơ thành viên mới' : 'Thêm chỉ số ban đầu';
  const subtitle =
    step === 1
      ? `Thêm thông tin người thân vào sổ ${familyName ? `của ${familyName}` : 'sức khỏe gia đình'}`
      : 'Tất cả các ô bên dưới đều tùy chọn';
  return (
    <header className="shrink-0 border-b border-border/35 bg-surface px-6 pt-5 pb-4 max-md:px-5 max-md:pt-4 max-md:pb-3.5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span
          aria-hidden="true"
          className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px] border border-border/40 bg-accent-soft"
        >
          <img src="/images/profiles/profile-add.svg" alt="" width={24} height={24} />
        </span>
        <button
          type="button"
          disabled={pending}
          onClick={onClose}
          aria-label="Đóng"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-soft transition-colors hover:bg-choice-soft disabled:cursor-default disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
        >
          <img src="/images/household/stitch/home-close.svg" alt="" width={18} height={18} />
        </button>
      </div>
      <h2
        id={titleId}
        className="auth-heading text-[26px] leading-tight font-bold text-accent max-md:text-[22px]"
      >
        {title}
      </h2>
      <p className="mt-1 text-body text-text-secondary max-md:text-caption">{subtitle}</p>
      {showStepper && <ProfileFormStepper step={step} />}
    </header>
  );
}
