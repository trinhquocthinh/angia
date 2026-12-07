const FIELD_LABELS: Record<string, string> = {
  systolic: 'tâm thu',
  diastolic: 'tâm trương',
  pulse: 'mạch',
  glucoseValue: 'đường huyết',
};

type Props = {
  fields: string[];
  confirmed: boolean;
  onConfirm: (confirmed: boolean) => void;
};

// BR-021 & BR-033: xác nhận số đo ngoài khoảng khả dĩ để tránh gõ nhầm, không đánh giá lâm sàng.
export function ProfileOutOfRangeConfirm({ fields, confirmed, onConfirm }: Props) {
  const names = fields.map((field) => FIELD_LABELS[field] ?? field).join(', ');
  return (
    <div role="alert" className="rounded-2xl border border-warning/45 bg-warning-soft p-4 text-warning">
      <p className="text-caption leading-relaxed">
        Số <strong>{names}</strong> nằm ngoài khoảng giá trị máy đo thường ghi nhận. Vui lòng kiểm tra lại để
        tránh gõ nhầm chữ số.
      </p>
      <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-caption font-semibold">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => onConfirm(event.target.checked)}
          className="h-5 w-5 shrink-0 accent-accent"
        />
        Tôi đã kiểm tra lại, số đo đúng như trên máy
      </label>
    </div>
  );
}
