import type { ProfileFormErrors, ProfileMetricsValues } from '../useProfileForm';
import { BloodGlucoseFields } from './BloodGlucoseFields';
import { BloodPressureFields } from './BloodPressureFields';

type Props = {
  metrics: ProfileMetricsValues;
  errors: ProfileFormErrors;
  flagged: string[];
  onChange: <K extends keyof ProfileMetricsValues>(field: K, value: ProfileMetricsValues[K]) => void;
};

// Khối Lần đo đầu tiên (chỉ hiện cho thành viên từ 60 tuổi theo BR-091, Form B).
export function ProfileInitialMeasurementFields({ metrics, errors, flagged, onChange }: Props) {
  return (
    <section className="profile-group-card profile-group-card-senior" aria-label="Lần đo đầu tiên">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-body font-bold text-accent">
          Lần đo đầu tiên <span className="text-caption font-normal text-text-secondary">(tùy chọn)</span>
        </h3>
        <span className="rounded-full bg-accent-fixed px-2.5 py-0.5 text-caption font-semibold text-accent">
          Từ 60 tuổi
        </span>
      </div>
      <p className="text-caption text-text-secondary">
        Ghi thành lần đo đầu tiên trong sổ theo dõi, giờ đo lấy theo thời điểm tạo hồ sơ.
      </p>
      <BloodPressureFields metrics={metrics} errors={errors} flagged={flagged} onChange={onChange} />
      <BloodGlucoseFields
        value={metrics.glucoseValue}
        unit={metrics.glucoseUnit}
        valueError={errors.glucoseValue}
        unitError={errors.glucoseUnit}
        flagged={flagged.includes('glucoseValue')}
        onChange={onChange}
      />
    </section>
  );
}
