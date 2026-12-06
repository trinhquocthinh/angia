import { Link } from '@tanstack/react-router';
import {
  formatBodyMetricsText,
  formatMeasurementStamp,
  formatMetricNumber,
} from '../../application/formatProfileMetrics';
import type { ProfileListItem } from '../../application/ports';

function LedgerReadingRow({
  icon,
  label,
  value,
  stamp,
}: {
  icon: string;
  label: string;
  value: string;
  stamp: string;
}) {
  return (
    <div className="profile-ledger-row">
      <span className="profile-ledger-key">
        <img
          src={icon}
          alt=""
          width={18}
          height={18}
          loading="lazy"
          aria-hidden="true"
          className="h-[18px] w-[18px] shrink-0 object-contain"
        />
        {label}
      </span>
      <div className="profile-ledger-val-col">
        <span className="profile-ledger-val">{value}</span>
        <span className="profile-ledger-time">{stamp}</span>
      </div>
    </div>
  );
}

// Tầng 2 trên thẻ hồ sơ theo mockup Page C: sổ chỉ số cơ thể và lần đo gần nhất (BR-033 trung tính).
export function ProfileCardMetrics({ profile }: { profile: ProfileListItem }) {
  if (profile.consentStatus !== 'confirmed') return null;
  const bodyText = formatBodyMetricsText(profile.heightCm, profile.weightKg);
  const bp = profile.latestBloodPressure;
  const bg = profile.latestBloodGlucose;

  return (
    <div className="profile-ledger-box">
      {bodyText ? (
        <div className="profile-ledger-row">
          <span className="profile-ledger-key">Cao · Nặng</span>
          <div className="profile-ledger-val-col">
            <span className="profile-ledger-val">{bodyText}</span>
          </div>
        </div>
      ) : (
        <div className="profile-ledger-empty">
          <span>Cao · Nặng</span>
          <Link
            to="/profiles/$profileId"
            params={{ profileId: profile.id }}
            className="inline-flex min-h-11 items-center whitespace-nowrap font-bold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            + Thêm
          </Link>
        </div>
      )}
      {bp && (
        <LedgerReadingRow
          icon="/images/documents/doc-monitor.svg"
          label="Huyết áp"
          value={`${bp.systolic}/${bp.diastolic} mmHg`}
          stamp={formatMeasurementStamp(bp.measuredOn, bp.measuredTime)}
        />
      )}
      {bg && (
        <LedgerReadingRow
          icon="/images/profile-sections/metric-glucose.svg"
          label="Đường huyết"
          value={`${formatMetricNumber(bg.value)} ${bg.unit}`}
          stamp={formatMeasurementStamp(bg.measuredOn, bg.measuredTime)}
        />
      )}
    </div>
  );
}
