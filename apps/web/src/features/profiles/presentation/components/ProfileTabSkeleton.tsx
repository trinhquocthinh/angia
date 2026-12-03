// Khung xương dùng chung cho các tab chi tiết hồ sơ để ổn định chiều cao trang khi chuyển tab trên di động.
export function ProfileTabSkeleton({ label, withHeader = false }: { label: string; withHeader?: boolean }) {
  return (
    <div role="status" aria-label={`Đang tải ${label}`} className="flex min-h-[360px] flex-col gap-4">
      <span className="sr-only">Đang tải {label}…</span>
      {withHeader && (
        <div className="profile-bento-card flex flex-col gap-4 p-4 sm:p-5 lg:p-6" aria-hidden="true">
          <div className="flex items-center gap-3.5">
            <div className="h-[68px] w-[68px] shrink-0 animate-pulse rounded-full bg-surface-container motion-reduce:animate-none" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-6 w-44 max-w-full animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
              <div className="h-4 w-32 max-w-full animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
            </div>
          </div>
          <div className="flex gap-2 overflow-hidden pt-2">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="h-10 w-28 shrink-0 animate-pulse rounded-full bg-surface-container motion-reduce:animate-none"
              />
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
        {[0, 1].map((key) => (
          <div key={key} className="profile-bento-card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-surface-container motion-reduce:animate-none" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-5 w-2/3 animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
                <div className="h-3.5 w-1/3 animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
              </div>
            </div>
            <div className="h-14 w-full animate-pulse rounded-2xl bg-surface-container motion-reduce:animate-none" />
            <div className="h-10 w-3/4 animate-pulse rounded-xl bg-surface-container motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}
