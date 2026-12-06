import { showsVitals } from '@angia/contracts';
import { readBirthYear } from '../../application/readBirthYear';
import { BodyMetricsFields } from './BodyMetricsFields';

type Props = {
  birthYear: string;
  vitalsEnabled: boolean;
  heightCm: string;
  weightKg: string;
  canEditBodyMetrics: boolean;
  currentYear: number;
  yearError: string | null;
  heightError: string | null;
  weightError: string | null;
  onBirthYearChange: (value: string) => void;
  onVitalsChange: (value: boolean) => void;
  onHeightChange: (value: string) => void;
  onWeightChange: (value: string) => void;
};

function EditVitalsSwitch({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-caption font-semibold">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          aria-describedby="edit-vitals-help"
          onChange={(event) => onChange(event.currentTarget.checked)}
          className="h-5 w-5 accent-accent"
        />
        Theo dõi huyết áp, đường huyết
      </label>
      <p id="edit-vitals-help" className="mt-1 text-caption text-text-secondary">
        Bật khi bác sĩ yêu cầu theo dõi cho bé.
      </p>
    </div>
  );
}

export function EditProfileFields(props: Props) {
  const year = readBirthYear(props.birthYear, props.currentYear);
  const child = year !== null && !showsVitals({ birthYear: year, vitalsEnabled: null }, props.currentYear);
  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="edit-profile-year" className="text-caption font-semibold">
          Năm sinh <span aria-hidden="true">*</span>
        </label>
        <input
          id="edit-profile-year"
          name="birthYear"
          type="text"
          inputMode="numeric"
          required
          autoFocus
          value={props.birthYear}
          onChange={(event) => props.onBirthYearChange(event.currentTarget.value)}
          aria-invalid={Boolean(props.yearError)}
          aria-describedby={props.yearError ? 'edit-year-error' : undefined}
          className="mt-2 block min-h-12 w-full rounded-xl border-[1.5px] border-border/75 bg-bg p-3 text-body tabular-nums"
        />
        {props.yearError && (
          <p id="edit-year-error" role="alert" className="mt-2 text-body text-danger">
            {props.yearError}
          </p>
        )}
      </div>
      {props.canEditBodyMetrics && (
        <div className="space-y-2">
          <div className="text-caption font-semibold text-accent">
            Chỉ số cơ thể <span className="font-normal text-text-secondary">(tùy chọn)</span>
          </div>
          <BodyMetricsFields
            idPrefix="edit-profile"
            heightCm={props.heightCm}
            weightKg={props.weightKg}
            heightError={props.heightError}
            weightError={props.weightError}
            onHeightChange={props.onHeightChange}
            onWeightChange={props.onWeightChange}
          />
          <p className="text-caption text-text-secondary">
            Để trống để xóa chiều cao hoặc cân nặng đã lưu trên hồ sơ.
          </p>
        </div>
      )}
      {child && <EditVitalsSwitch checked={props.vitalsEnabled} onChange={props.onVitalsChange} />}
    </div>
  );
}
