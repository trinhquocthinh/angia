import { PushClayIcon } from './PushClayIcon';
import { PushIcon } from './PushIcon';

// Mô phỏng đúng nội dung public/sw.js gửi ra: tiêu đề "AN GIA", nội dung "Đến giờ dùng thuốc", không kèm chi tiết.
export function LockScreenPreview() {
  return (
    <section className="push-bento-card p-5 lg:p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2.5 text-body font-semibold text-text-primary">
          <PushClayIcon name="push-phone-lock" size={28} />
          <span>Mô phỏng màn hình khóa</span>
        </h2>
        <span className="shrink-0 rounded-full border border-accent/18 bg-accent-soft px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap text-accent">
          Bảo vệ riêng tư
        </span>
      </div>
      <div className="push-lockscreen-stage" aria-hidden="true">
        <div className="mb-3 flex flex-col items-center text-center text-on-accent">
          <span className="text-heading-1 font-semibold tracking-tight tabular-nums">12:30</span>
          <span className="text-caption opacity-80">Màn hình khóa</span>
        </div>
        <div className="push-lockscreen-banner flex items-start gap-3 p-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft p-1 shadow-2xs">
            <img
              src="/logo.webp"
              alt=""
              width={28}
              height={28}
              loading="lazy"
              className="h-7 w-7 rounded-lg object-contain"
            />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-caption">
              <span className="font-bold text-accent">AN GIA</span>
              <span className="text-text-secondary">Bây giờ</span>
            </div>
            <p className="mt-0.5 text-body font-semibold text-text-primary">Đến giờ dùng thuốc</p>
          </div>
        </div>
      </div>
      <p className="mt-3.5 flex items-start gap-2 text-caption text-text-secondary">
        <span className="mt-0.5 shrink-0 text-accent">
          <PushIcon name="lock" size={14} />
        </span>
        <span>
          Tên thuốc, liều lượng và thành viên không hiện trên màn hình khóa — chỉ xem được sau khi đăng nhập
          AN GIA.
        </span>
      </p>
    </section>
  );
}
