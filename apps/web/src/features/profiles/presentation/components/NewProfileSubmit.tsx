import type { ProfileFormStep } from '../useProfileForm';

type Props = {
  step: ProfileFormStep;
  showMetricsStep: boolean;
  canContinue: boolean;
  submitDisabled: boolean;
  pending: boolean;
  onContinue: () => void;
  onBack: () => void;
};

const primaryBtn =
  'inline-flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3 text-center text-body font-bold text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-default disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';

const secondaryBtn =
  'inline-flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-border bg-accent-soft px-4 py-3 text-center text-body font-semibold text-accent transition-colors hover:bg-choice-soft disabled:cursor-default disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';

const AddIcon = () => (
  <img
    src="/images/profiles/profile-add.svg"
    alt=""
    width={20}
    height={20}
    aria-hidden="true"
    className="profile-icon-on-accent shrink-0"
  />
);

// Thanh hành động ghim đáy hộp thoại tạo hồ sơ theo mockup Form B.
export function NewProfileSubmit({
  step,
  showMetricsStep,
  canContinue,
  submitDisabled,
  pending,
  onContinue,
  onBack,
}: Props) {
  return (
    <footer className="sticky bottom-0 -mx-6 mt-2 border-t border-border bg-surface px-6 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-md:-mx-5 max-md:px-5">
      {step === 2 ? (
        <div key="step-2" className="flex items-center gap-2.5">
          <button type="button" disabled={pending} onClick={onBack} className={secondaryBtn}>
            <img
              src="/images/household/stitch/forgot-arrow_back.svg"
              alt=""
              width={18}
              height={18}
              aria-hidden="true"
            />
            <span>Quay lại</span>
          </button>
          <button type="submit" disabled={submitDisabled} className={primaryBtn}>
            <AddIcon />
            <span>{pending ? 'Đang lưu…' : 'Tạo hồ sơ'}</span>
          </button>
        </div>
      ) : showMetricsStep ? (
        <div key="step-1-metrics" className="flex flex-col gap-2.5">
          <button type="submit" disabled={submitDisabled} className={`${primaryBtn} w-full`}>
            <AddIcon />
            <span>{pending ? 'Đang lưu…' : 'Tạo hồ sơ ngay'}</span>
          </button>
          <button
            type="button"
            disabled={!canContinue || pending}
            onClick={onContinue}
            className={`${secondaryBtn} w-full`}
          >
            <span>Thêm chỉ số (tùy chọn)</span>
          </button>
        </div>
      ) : (
        <button type="submit" disabled={submitDisabled} className={`${primaryBtn} w-full`}>
          <AddIcon />
          <span>{pending ? 'Đang lưu…' : 'Tạo hồ sơ'}</span>
        </button>
      )}
    </footer>
  );
}
