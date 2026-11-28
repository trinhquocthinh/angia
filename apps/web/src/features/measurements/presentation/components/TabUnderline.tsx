// Viền bo tròn trượt của tab đang mở (nền trong suốt để không che chữ/icon khi trình duyệt dựng ::view-transition).
export function TabUnderline({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <span
      aria-hidden="true"
      className="angia-tab-indicator pointer-events-none absolute inset-0 rounded-[14px] border border-accent/20 bg-transparent"
    />
  );
}
