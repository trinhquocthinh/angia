import type { ProfileFormErrors, ProfileMetricsValues } from '../useProfileForm';
import { BodyMetricsFields } from './BodyMetricsFields';
import { ProfileAgeAvatar } from './ProfileAgeAvatar';
import { ProfileInitialMeasurementFields } from './ProfileInitialMeasurementFields';
import { ProfileOutOfRangeConfirm } from './ProfileOutOfRangeConfirm';

type Props = {
  displayName: string;
  birthYear: number | null;
  age: number | null;
  isSenior: boolean;
  metrics: ProfileMetricsValues;
  errors: ProfileFormErrors;
  outOfRangeFields: string[];
  confirmOutOfRange: boolean;
  onMetricChange: <K extends keyof ProfileMetricsValues>(field: K, value: ProfileMetricsValues[K]) => void;
  onConfirmOutOfRange: (confirmed: boolean) => void;
};

function MemberBanner({
  displayName,
  birthYear,
  age,
}: {
  displayName: string;
  birthYear: number | null;
  age: number | null;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/45 bg-accent-soft px-4 py-3">
      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-surface" aria-hidden="true">
        <ProfileAgeAvatar displayName={displayName} birthYear={birthYear} size={40} />
      </span>
      <div className="min-w-0">
        <div className="auth-heading truncate text-body font-bold text-accent">{displayName}</div>
        {birthYear !== null && age !== null && (
          <div className="text-caption text-text-secondary tabular-nums">
            {age} tuổi · Năm sinh {birthYear}
          </div>
        )}
      </div>
    </div>
  );
}

// Bước 2 tạo hồ sơ: chỉ số cơ thể cho mọi tuổi và lần đo đầu tiên khi từ 60 tuổi (Form B).
export function ProfileMetricsStep(props: Props) {
  return (
    <div className="space-y-4">
      <MemberBanner displayName={props.displayName} birthYear={props.birthYear} age={props.age} />
      <section className="profile-group-card" aria-label="Chỉ số cơ thể">
        <h3 className="text-body font-bold text-accent">
          Chỉ số cơ thể <span className="text-caption font-normal text-text-secondary">(tùy chọn)</span>
        </h3>
        <BodyMetricsFields
          idPrefix="profile"
          heightCm={props.metrics.heightCm}
          weightKg={props.metrics.weightKg}
          heightError={props.errors.heightCm}
          weightError={props.errors.weightKg}
          onHeightChange={(value) => props.onMetricChange('heightCm', value)}
          onWeightChange={(value) => props.onMetricChange('weightKg', value)}
        />
        {!props.isSenior && (
          <p className="text-caption text-text-secondary">
            Lưu trực tiếp trên hồ sơ và có thể chỉnh sửa lại bất cứ lúc nào.
          </p>
        )}
      </section>
      {props.isSenior ? (
        <ProfileInitialMeasurementFields
          metrics={props.metrics}
          errors={props.errors}
          flagged={props.outOfRangeFields}
          onChange={props.onMetricChange}
        />
      ) : (
        <p className="rounded-2xl border border-dashed border-border bg-surface px-4 py-3.5 text-caption text-text-secondary">
          Chưa nhớ chính xác? Bạn có thể để trống và bấm <strong>Tạo hồ sơ</strong> ngay, rồi bổ sung sau
          trong trang chi tiết hồ sơ.
        </p>
      )}
      {props.outOfRangeFields.length > 0 && (
        <ProfileOutOfRangeConfirm
          fields={props.outOfRangeFields}
          confirmed={props.confirmOutOfRange}
          onConfirm={props.onConfirmOutOfRange}
        />
      )}
    </div>
  );
}
