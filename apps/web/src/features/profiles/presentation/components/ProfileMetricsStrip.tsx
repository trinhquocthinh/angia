import type { ReactNode } from 'react';
import { currentVietnamYear } from '../../application/currentVietnamYear';
import { formatMeasurementStamp, formatMetricNumber } from '../../application/formatProfileMetrics';
import type { ProfileListItem } from '../../application/ports';

type Props = {
  birthYear: number | null;
  heightCm: number | null;
  weightKg: number | null;
  latestBloodPressure: ProfileListItem['latestBloodPressure'];
  latestBloodGlucose: ProfileListItem['latestBloodGlucose'];
};

function SummaryColumn({
  icon,
  label,
  value,
  sub,
}: {
  icon?: string;
  label: string;
  value: ReactNode;
  sub: string;
}) {
  return (
    <div className="profile-summary-col">
      <div className="profile-summary-head">
        {icon && (
          <img
            src={icon}
            alt=""
            width={20}
            height={20}
            aria-hidden="true"
            className="h-5 w-5 shrink-0 object-contain"
          />
        )}
        <span>{label}</span>
      </div>
      <div className="profile-summary-val">{value}</div>
      <div className="profile-summary-sub">{sub}</div>
    </div>
  );
}

const emptyText = (text: string) => <span className="text-body font-medium text-text-secondary">{text}</span>;

function SeniorLatestColumns({
  bp,
  bg,
}: {
  bp: ProfileListItem['latestBloodPressure'];
  bg: ProfileListItem['latestBloodGlucose'];
}) {
  const bpSub = bp
    ? `${formatMeasurementStamp(bp.measuredOn, bp.measuredTime)}${bp.pulse !== null ? ` · Mạch ${bp.pulse} lần/phút` : ''}`
    : 'Chưa ghi nhận';
  const bgSub = bg ? formatMeasurementStamp(bg.measuredOn, bg.measuredTime) : 'Chưa ghi nhận';
  return (
    <>
      <SummaryColumn
        icon="/images/documents/doc-monitor.svg"
        label="Huyết áp gần nhất"
        value={
          bp ? (
            <>
              {bp.systolic}/{bp.diastolic} <span className="profile-summary-unit">mmHg</span>
            </>
          ) : (
            emptyText('Chưa có số đo')
          )
        }
        sub={bpSub}
      />
      <SummaryColumn
        icon="/images/profile-sections/metric-glucose.svg"
        label="Đường huyết gần nhất"
        value={
          bg ? (
            <>
              {formatMetricNumber(bg.value)} <span className="profile-summary-unit">{bg.unit}</span>
            </>
          ) : (
            emptyText('Chưa có số đo')
          )
        }
        sub={bgSub}
      />
    </>
  );
}

// Dải tóm tắt sổ tay đầu trang chi tiết hồ sơ: 4 cột từ 60 tuổi, 2 cột dưới 60 tuổi (Page C, BR-033).
export function ProfileMetricsStrip({
  birthYear,
  heightCm,
  weightKg,
  latestBloodPressure,
  latestBloodGlucose,
}: Props) {
  const isSenior = birthYear !== null && currentVietnamYear() - birthYear >= 60;
  return (
    <div className={isSenior ? 'profile-summary-strip-4' : 'profile-summary-strip-2'}>
      <SummaryColumn
        label="Chiều cao"
        value={
          heightCm !== null ? (
            <>
              {formatMetricNumber(heightCm)} <span className="profile-summary-unit">cm</span>
            </>
          ) : (
            emptyText('Chưa ghi')
          )
        }
        sub="Lưu trên hồ sơ"
      />
      <SummaryColumn
        label="Cân nặng"
        value={
          weightKg !== null ? (
            <>
              {formatMetricNumber(weightKg)} <span className="profile-summary-unit">kg</span>
            </>
          ) : (
            emptyText('Chưa ghi')
          )
        }
        sub="Lưu trên hồ sơ"
      />
      {isSenior && <SeniorLatestColumns bp={latestBloodPressure} bg={latestBloodGlucose} />}
    </div>
  );
}
