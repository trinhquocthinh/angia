import type { ProfileFormErrors, ProfileMetricsValues } from '../useProfileForm';
import { MetricInputBox } from './MetricInputBox';

type Props = {
  metrics: ProfileMetricsValues;
  errors: ProfileFormErrors;
  flagged: string[];
  onChange: <K extends keyof ProfileMetricsValues>(field: K, value: ProfileMetricsValues[K]) => void;
};

function BloodPressurePair({ metrics, errors, flagged, onChange }: Props) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
      <MetricInputBox
        id="profile-systolic"
        name="systolic"
        label="Tâm thu"
        inputMode="numeric"
        value={metrics.systolic}
        placeholder="Ví dụ: 132"
        unit="mmHg"
        unitHideMobile
        error={errors.systolic}
        flagged={flagged.includes('systolic')}
        onChange={(next) => onChange('systolic', next)}
      />
      <span className="pt-8 text-heading-2 font-semibold text-text-secondary" aria-hidden="true">
        /
      </span>
      <MetricInputBox
        id="profile-diastolic"
        name="diastolic"
        label="Tâm trương"
        inputMode="numeric"
        value={metrics.diastolic}
        placeholder="Ví dụ: 84"
        unit="mmHg"
        unitHideMobile
        error={errors.diastolic}
        flagged={flagged.includes('diastolic')}
        onChange={(next) => onChange('diastolic', next)}
      />
    </div>
  );
}

// Khối nhập Huyết áp lần đo đầu tiên cho thành viên từ 60 tuổi (Form B).
export function BloodPressureFields(props: Props) {
  return (
    <div className="profile-metric-subbox">
      <div className="flex items-center gap-2.5 text-body font-semibold text-text-primary">
        <img
          src="/images/profile-sections/health-3d.png"
          alt=""
          width={26}
          height={26}
          aria-hidden="true"
          className="h-[26px] w-[26px] shrink-0 object-contain"
        />
        <span>Huyết áp (mmHg)</span>
      </div>
      <BloodPressurePair {...props} />
      <MetricInputBox
        id="profile-pulse"
        name="pulse"
        label={
          <>
            Mạch <span className="font-normal">(tùy chọn)</span>
          </>
        }
        inputMode="numeric"
        value={props.metrics.pulse}
        placeholder="Ví dụ: 74"
        unit="lần/phút"
        error={props.errors.pulse}
        flagged={props.flagged.includes('pulse')}
        onChange={(next) => props.onChange('pulse', next)}
      />
      <p className="text-caption text-text-secondary">
        Nhập đủ cả tâm thu và tâm trương (tâm thu lớn hơn tâm trương).
      </p>
    </div>
  );
}
