export function SelfSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={`Đang tải ${label}`} className="flex min-h-[280px] flex-col gap-3">
      <div aria-hidden="true" className="profile-bento-card flex flex-col gap-3 p-5">
        <div className="h-5 w-48 max-w-full animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
        <div className="h-16 w-full animate-pulse rounded-2xl bg-surface-container motion-reduce:animate-none" />
        <div className="h-12 w-3/4 animate-pulse rounded-2xl bg-surface-container motion-reduce:animate-none" />
      </div>
      <div aria-hidden="true" className="profile-bento-card flex flex-col gap-3 p-5">
        <div className="h-5 w-40 max-w-full animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
        <div className="h-16 w-full animate-pulse rounded-2xl bg-surface-container motion-reduce:animate-none" />
      </div>
    </div>
  );
}

export function SelfLoadError({ label, retry }: { label: string; retry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-[20px] bg-danger-soft p-5 text-caption"
    >
      <p>Không tải được {label}.</p>
      <button
        type="button"
        onClick={retry}
        className="min-h-11 rounded-xl bg-surface px-4 font-semibold text-accent"
      >
        Thử lại
      </button>
    </div>
  );
}
