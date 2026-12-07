import { MAX_FILES_PER_PICK } from '../../application/uploadQueue';

const FORMATS = ['JPG', 'PNG', 'HEIC', 'WebP'];
const HINT = 'mt-1 max-w-lg text-caption text-text-secondary';

function UploadFormats() {
  return (
    <>
      <span className={HINT}>Tối đa 30 MB mỗi ảnh, ảnh được che và nén trên máy trước khi gửi</span>
      <span className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-caption font-semibold text-text-secondary">
        {FORMATS.map((format) => (
          <span key={format} className="rounded-full bg-surface-container px-2.5 py-0.5 text-accent">
            {format}
          </span>
        ))}
        <span className="ml-1 font-medium text-text-secondary">
          Tối đa {MAX_FILES_PER_PICK} ảnh mỗi lần chọn
        </span>
      </span>
    </>
  );
}

function UploadDropActions({
  disabled,
  libraryInputId,
  cameraInputId,
}: {
  disabled: boolean;
  libraryInputId: string;
  cameraInputId: string;
}) {
  const lockedStyle = disabled ? 'pointer-events-none opacity-60' : 'cursor-pointer';
  return (
    <div className="mt-5 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row">
      <label
        htmlFor={cameraInputId}
        aria-disabled={disabled}
        className={`upload-mobile-camera-btn min-h-btn w-full items-center justify-center gap-2 rounded-2xl bg-accent px-6 text-button-secondary font-semibold text-on-accent shadow-stitch-sm transition-colors duration-200 hover:bg-accent-hover motion-reduce:transition-none sm:w-auto ${lockedStyle}`}
      >
        <img
          src="/images/documents/doc-camera-upload.svg"
          alt=""
          width={20}
          height={20}
          loading="lazy"
          aria-hidden="true"
        />
        Chụp ảnh trực tiếp
      </label>
      <label
        htmlFor={libraryInputId}
        aria-disabled={disabled}
        className={`inline-flex min-h-btn w-full items-center justify-center gap-2 rounded-2xl border border-accent/45 bg-accent-soft px-6 text-button-secondary font-semibold text-accent shadow-stitch-sm transition-colors duration-200 hover:bg-accent hover:text-on-accent motion-reduce:transition-none sm:w-auto ${lockedStyle}`}
      >
        <img
          src="/images/documents/doc-photo.svg"
          alt=""
          width={20}
          height={20}
          loading="lazy"
          aria-hidden="true"
        />
        Duyệt ảnh từ thiết bị
      </label>
    </div>
  );
}

type UploadDropContentProps = {
  over: boolean;
  disabled: boolean;
  blockedReason: string | null;
  libraryInputId: string;
  cameraInputId: string;
};

// Phần hiển thị trong vùng thả ảnh theo Stitch 3D Bento v2.0; tách riêng hai nhãn chọn thư viện và chụp ảnh trực tiếp.
export function UploadDropContent({
  over,
  disabled,
  blockedReason,
  libraryInputId,
  cameraInputId,
}: UploadDropContentProps) {
  return (
    <>
      <span
        className={`doc-clay-emblem relative mb-3 transition-[translate] duration-200 ease-out motion-reduce:transition-none ${
          over ? '-translate-y-1' : disabled ? '' : 'group-hover:-translate-y-0.5'
        }`}
      >
        {over && (
          <span
            aria-hidden="true"
            className="upload-drop-halo absolute inset-0 rounded-[20px] bg-accent/20"
          />
        )}
        <img
          src="/images/documents/doc-drop-photo.svg"
          alt=""
          width={40}
          height={40}
          loading="lazy"
          aria-hidden="true"
        />
      </span>
      <span className="auth-heading text-heading-2 font-semibold text-balance text-accent">
        {over ? (
          'Thả ảnh vào đây'
        ) : (
          <>
            Kéo ảnh vào đây hoặc{' '}
            <label
              htmlFor={libraryInputId}
              className={`whitespace-nowrap text-accent underline underline-offset-4 ${
                disabled ? 'pointer-events-none' : 'cursor-pointer'
              }`}
            >
              Chọn ảnh
            </label>
          </>
        )}
      </span>
      {disabled ? (
        <span className={HINT}>{blockedReason ?? 'Đang gửi ảnh, chờ gửi xong rồi chọn thêm.'}</span>
      ) : (
        <UploadFormats />
      )}
      <UploadDropActions disabled={disabled} libraryInputId={libraryInputId} cameraInputId={cameraInputId} />
    </>
  );
}
