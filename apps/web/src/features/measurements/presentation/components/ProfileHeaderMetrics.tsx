import { formatMetricNumber } from '@src/features/profiles/application/formatProfileMetrics';
import type { ProfileListItem } from '@src/features/profiles/application/ports';

function shortDayMonth(isoDate: string): string {
  const [, month = '', day = ''] = isoDate.split('-');
  return day && month ? ` (${day}/${month})` : '';
}

type Props = {
  profile: ProfileListItem;
  showsVitals: boolean;
  confirmed: boolean;
};

// Dải chỉ số gọn ngay dưới tên hồ sơ (Stitch 460d955e, BR-033 trung tính, BR-049 ẩn HA/ĐH khi < 16 tuổi).
export function ProfileHeaderMetrics({ profile, showsVitals, confirmed }: Props) {
  const height =
    typeof profile.heightCm === 'number' ? `${formatMetricNumber(profile.heightCm)} cm` : 'Chưa ghi';
  const weight =
    typeof profile.weightKg === 'number' ? `${formatMetricNumber(profile.weightKg)} kg` : 'Chưa ghi';
  const bp = profile.latestBloodPressure;
  const bg = profile.latestBloodGlucose;
  const bpText = bp ? `${bp.systolic}/${bp.diastolic} mmHg${shortDayMonth(bp.measuredOn)}` : 'Chưa có số đo';
  const bgText = bg
    ? `${formatMetricNumber(bg.value)} ${bg.unit}${shortDayMonth(bg.measuredOn)}`
    : 'Chưa có số đo';

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-text-secondary tabular-nums">
      <span>
        Chiều cao: <strong className="font-semibold text-text-primary">{height}</strong>
      </span>
      <span aria-hidden="true">·</span>
      <span>
        Cân nặng: <strong className="font-semibold text-text-primary">{weight}</strong>
      </span>
      {showsVitals && confirmed && (
        <>
          <span aria-hidden="true">·</span>
          <span>
            Huyết áp: <strong className="font-semibold text-text-primary">{bpText}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Đường huyết: <strong className="font-semibold text-text-primary">{bgText}</strong>
          </span>
        </>
      )}
    </p>
  );
}
