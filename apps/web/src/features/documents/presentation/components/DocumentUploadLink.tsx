import { Link } from '@tanstack/react-router';

export function DocumentUploadLink() {
  return (
    <Link
      to="/upload"
      className="mb-6 inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-accent px-6 py-3 text-button-primary font-semibold text-on-accent shadow-stitch-sm transition-colors hover:bg-accent-hover active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
    >
      <img
        src="/images/documents/doc-camera-upload.svg"
        alt=""
        width={22}
        height={22}
        aria-hidden="true"
        className="shrink-0"
      />
      Chụp / chọn ảnh
    </Link>
  );
}
