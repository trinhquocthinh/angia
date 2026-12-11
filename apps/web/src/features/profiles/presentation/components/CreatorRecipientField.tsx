type Props = {
  accountName: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

// Hộp gợi ý nhận nhắc thuốc trên máy người tạo cho nhà 1 Chủ hộ (Stitch Màn 4, SPEC-004).
export function CreatorRecipientField({ accountName, checked, onChange }: Props) {
  return (
    <div className="rounded-2xl border border-border bg-accent-soft/60 p-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-accent"
        />
        <span className="min-w-0">
          <span className="block text-body font-semibold text-text-primary">
            Gửi thông báo nhắc thuốc của hồ sơ này về máy của tôi ({accountName})
          </span>
          <span className="mt-1 block text-caption text-text-secondary">
            Khung giờ mặc định: Sáng 07:30 · Trưa 12:00 · Chiều 17:00 · Tối 20:30 (đổi bất cứ lúc nào trong
            Tài khoản).
          </span>
        </span>
      </label>
    </div>
  );
}
