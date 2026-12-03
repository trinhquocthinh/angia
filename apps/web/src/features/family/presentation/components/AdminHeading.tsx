import { AdminClayIcon } from './AdminClayIcon';

const PILL =
  'inline-flex items-center gap-1.5 rounded-full border border-border/35 bg-bg px-3.5 py-1.5 text-caption font-medium text-text-primary tabular-nums';

export function AdminHeading({
  families,
  accounts,
  waiting,
}: {
  families: number;
  accounts: number;
  waiting: number;
}) {
  return (
    <section className="profile-bento-card relative flex flex-col justify-between gap-4 overflow-hidden p-5 sm:flex-row sm:items-center sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-8 h-56 w-56 rounded-full bg-accent-fixed/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/3 h-36 w-36 rounded-full bg-secondary-container/25 blur-2xl"
      />
      <div className="relative z-10 flex min-w-0 items-center gap-4">
        <AdminClayIcon name="system-admin" size={56} className="size-12 sm:size-14" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="m-0 inline-flex w-fit items-center gap-2 rounded-full bg-accent-soft px-3 py-0.5 text-caption font-semibold uppercase tracking-wider text-accent">
            <span aria-hidden="true" className="size-2 rounded-full bg-secondary" />
            Trung tâm điều phối hệ thống
          </p>
          <h1 className="auth-heading m-0 text-heading-1 font-semibold tracking-tight text-accent">
            Quản trị hệ thống
          </h1>
        </div>
      </div>
      <div className="relative z-10 flex flex-wrap items-center gap-2">
        <span className={PILL}>{families} nhóm gia đình</span>
        <span className={PILL}>{accounts} tài khoản</span>
        {waiting > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-3.5 py-1.5 text-caption font-semibold text-on-secondary-container tabular-nums">
            {waiting} tài khoản chờ vào nhóm
          </span>
        )}
      </div>
    </section>
  );
}
