import type { GlucoseUnitChoice } from '../../application/readInitialMeasurementDraft';
import type { ProfileMetricsValues } from '../useProfileForm';
import { MetricInputBox } from './MetricInputBox';

type Props = {
  value: string;
  unit: GlucoseUnitChoice;
  valueError?: string | undefined;
  unitError?: string | undefined;
  flagged: boolean;
  onChange: <K extends keyof ProfileMetricsValues>(field: K, value: ProfileMetricsValues[K]) => void;
};

const UNIT_OPTIONS: readonly ('mmol/L' | 'mg/dL')[] = ['mmol/L', 'mg/dL'];

// Khối nhập Đường huyết lần đo đầu tiên cho thành viên từ 60 tuổi (Form B).
export function BloodGlucoseFields({ value, unit, valueError, unitError, flagged, onChange }: Props) {
  return (
    <div className="profile-metric-subbox">
      <div className="flex items-center gap-2.5 text-body font-semibold text-text-primary">
        <img
          src="/images/profile-sections/metric-glucose.svg"
          alt=""
          width={26}
          height={26}
          aria-hidden="true"
          className="h-[26px] w-[26px] shrink-0 object-contain"
        />
        <span>Đường huyết</span>
      </div>
      <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-[1fr_auto]">
        <MetricInputBox
          id="profile-glucose"
          name="glucoseValue"
          label="Giá trị đo"
          value={value}
          placeholder="Ví dụ: 5,8 hoặc 108"
          error={valueError}
          flagged={flagged}
          onChange={(next) => onChange('glucoseValue', next)}
        />
        <div
          role="radiogroup"
          aria-label="Đơn vị đường huyết"
          className="profile-unit-segment w-full sm:w-auto"
        >
          {UNIT_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={unit === option}
              onClick={() => onChange('glucoseUnit', option)}
              className={`profile-unit-opt flex-1 cursor-pointer sm:flex-none ${unit === option ? 'profile-unit-opt-active' : ''}`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      {unitError && (
        <p role="alert" className="text-caption text-danger">
          {unitError}
        </p>
      )}
    </div>
  );
}
