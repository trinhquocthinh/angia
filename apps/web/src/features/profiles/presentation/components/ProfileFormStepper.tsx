import type { ProfileFormStep } from '../useProfileForm';

// Thanh tiến trình 2 bước của hộp thoại tạo hồ sơ theo mockup Form B.
export function ProfileFormStepper({ step }: { step: ProfileFormStep }) {
  const step1State = step === 1 ? 'active' : 'done';
  const step2State = step === 2 ? 'active' : 'pending';
  return (
    <div className="profile-stepper mt-4" aria-label="Tiến trình tạo hồ sơ">
      <div className={`profile-step-item profile-step-${step1State}`}>
        <div className="profile-step-bar" aria-hidden="true" />
        <div className="profile-step-label">
          <span className="profile-step-num" aria-hidden="true">
            {step === 2 ? '✓' : '1'}
          </span>
          <span>Thông tin</span>
        </div>
      </div>
      <div className={`profile-step-item profile-step-${step2State}`}>
        <div className="profile-step-bar" aria-hidden="true" />
        <div className="profile-step-label">
          <span className="profile-step-num" aria-hidden="true">
            2
          </span>
          <span>
            Chỉ số<span className="max-sm:hidden"> (tùy chọn)</span>
          </span>
        </div>
      </div>
    </div>
  );
}
