import { Link } from '@tanstack/react-router';

export function UploadManualLink({ profileId }: { profileId: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-body text-text-secondary">
      <span>Không muốn chụp ảnh?</span>
      {profileId ? (
        <Link
          to="/profiles/$profileId/manual"
          params={{ profileId }}
          search={{ type: 'prescription' }}
          className="inline-flex min-h-11 items-center rounded-xl border border-accent/45 px-4 font-semibold text-accent hover:bg-accent-soft focus-visible:outline-3 focus-visible:outline-focus"
        >
          Nhập tay đơn thuốc
        </Link>
      ) : (
        <span>Chọn hồ sơ ở trên để nhập tay đơn thuốc.</span>
      )}
    </div>
  );
}
