import { MetricInputBox } from './MetricInputBox';

type Props = {
  idPrefix: string;
  heightCm: string;
  weightKg: string;
  heightError?: string | null | undefined;
  weightError?: string | null | undefined;
  onHeightChange: (value: string) => void;
  onWeightChange: (value: string) => void;
};

// Hai ô chiều cao và cân nặng dùng chung giữa Bước 2 tạo hồ sơ và Sửa hồ sơ (BR-090).
export function BodyMetricsFields({
  idPrefix,
  heightCm,
  weightKg,
  heightError,
  weightError,
  onHeightChange,
  onWeightChange,
}: Props) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <MetricInputBox
        id={`${idPrefix}-height`}
        name="heightCm"
        label="Chiều cao"
        value={heightCm}
        placeholder="Ví dụ: 158"
        unit="cm"
        error={heightError}
        onChange={onHeightChange}
      />
      <MetricInputBox
        id={`${idPrefix}-weight`}
        name="weightKg"
        label="Cân nặng"
        value={weightKg}
        placeholder="Ví dụ: 53"
        unit="kg"
        error={weightError}
        onChange={onWeightChange}
      />
    </div>
  );
}
