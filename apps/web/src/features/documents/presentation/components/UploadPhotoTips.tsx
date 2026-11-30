import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { revealStyle } from '@src/shared/ui/revealStyle';

const TIPS = [
  'Đủ sáng, không bị lóa hay đổ bóng',
  'Giữ máy thẳng, chữ rõ nét',
  'Chụp trọn phần thuốc, chỉ số và ngày',
];

// Chỉ hiện khi chưa chọn ảnh nào: gợi ý cách chụp, không nói gì về nội dung y tế trên giấy (BR-033).
export function UploadPhotoTips() {
  return (
    <section
      aria-labelledby="upload-tips-title"
      className="angia-modal-reveal flex flex-col gap-2.5 rounded-2xl border border-border/35 bg-surface/85 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-5"
      style={revealStyle(6)}
    >
      <h2
        id="upload-tips-title"
        className="inline-flex shrink-0 items-center gap-2 text-caption font-semibold text-accent"
      >
        <img
          src="/images/documents/doc-photo-tips.svg"
          alt=""
          width={20}
          height={20}
          loading="lazy"
          aria-hidden="true"
        />
        Để ảnh dễ đọc
      </h2>
      <ul className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-5">
        {TIPS.map((tip) => (
          <li key={tip} className="flex items-center gap-1.5 text-caption text-text-secondary">
            <span className="text-secondary">
              <AdminIcon name="check_circle" size={16} />
            </span>
            {tip}
          </li>
        ))}
      </ul>
    </section>
  );
}
