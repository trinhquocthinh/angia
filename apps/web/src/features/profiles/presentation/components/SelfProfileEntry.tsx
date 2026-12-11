import { Link } from '@tanstack/react-router';

// Lối vào "Hồ sơ của tôi" trên trang chủ của member đã liên kết (Design §9.1).
export function SelfProfileEntry() {
  return (
    <section className="flex flex-col items-start gap-4 rounded-2xl bg-surface p-8">
      <h2 className="auth-heading text-heading-2 text-accent">Hồ sơ của tôi</h2>
      <p className="text-caption text-text-secondary">
        Xem thuốc hôm nay, lịch hẹn và diễn biến của chính bạn. Người chăm sóc chính vẫn là người nhập và sửa
        dữ liệu.
      </p>
      <Link
        to="/me/medications"
        className="min-h-[46px] content-center rounded-full bg-accent px-6 font-semibold text-on-accent"
      >
        Mở hồ sơ của tôi
      </Link>
    </section>
  );
}
