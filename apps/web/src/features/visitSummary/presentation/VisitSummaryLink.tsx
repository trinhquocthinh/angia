import { Link } from '@tanstack/react-router';

// Lối vào bản tóm tắt đi khám từ đầu trang hồ sơ theo mockup Page C.
export function VisitSummaryLink({ profileId }: { profileId: string }) {
  return (
    <Link
      to="/profiles/$profileId/summary"
      params={{ profileId }}
      className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-[14px] border border-border/45 bg-accent-soft px-4 text-button-secondary font-bold text-accent transition-colors hover:bg-choice-soft max-sm:flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <img
        src="/images/documents/doc-file.svg"
        alt=""
        width={18}
        height={18}
        aria-hidden="true"
        className="shrink-0"
      />
      Tóm tắt đi khám
    </Link>
  );
}
