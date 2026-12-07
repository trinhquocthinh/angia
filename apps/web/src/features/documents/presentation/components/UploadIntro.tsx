import { revealStyle } from '@src/shared/ui/revealStyle';

// Không dùng các tuyên bố trong bản Stitch chưa đúng thực tế (mã hóa đầu cuối, AI nội bộ, mã phiên, chuẩn HL7, tên gói).
export function UploadIntro() {
  return (
    <div className="angia-modal-reveal flex flex-col gap-3" style={revealStyle(0)}>
      <div className="flex items-center gap-3.5">
        <span className="doc-clay-tile" aria-hidden="true">
          <img
            src="/images/documents/doc-upload-hero.svg"
            alt=""
            width={28}
            height={28}
            loading="lazy"
            aria-hidden="true"
          />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="auth-heading text-heading-1 font-semibold tracking-tight text-accent">
            Thêm giấy tờ
          </h1>
          <p className="text-caption text-text-secondary">
            Chọn người nhận, chụp hoặc chọn ảnh rồi che định danh trước khi gửi duyệt.
          </p>
        </div>
      </div>
      <section className="flex items-center gap-2.5 rounded-2xl border border-accent/45 bg-accent-soft px-3.5 py-2.5">
        <img
          src="/images/documents/doc-privacy-shield.svg"
          alt=""
          width={20}
          height={20}
          loading="lazy"
          aria-hidden="true"
          className="shrink-0"
        />
        <p className="text-caption text-text-primary">
          <strong className="font-semibold text-accent">Riêng tư:</strong> Chỉ chụp thuốc, chỉ số, ngày. Không
          chụp họ tên, mã bệnh nhân hoặc số bảo hiểm y tế.
        </p>
      </section>
    </div>
  );
}
