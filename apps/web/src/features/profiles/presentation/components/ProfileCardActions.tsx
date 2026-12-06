import { Link } from '@tanstack/react-router';

const utilityBtn =
  'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-2 text-caption font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';

// Chân thẻ hồ sơ theo mockup Page C; nút xóa luôn ở cuối DOM (SPEC-007, TC-382).
export function ProfileCardActions({
  profileId,
  onDelete,
  onWithdraw,
}: {
  profileId: string;
  onDelete: () => void;
  onWithdraw?: (() => void) | undefined;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Link
        to="/profiles/$profileId"
        params={{ profileId }}
        className="flex min-h-11 items-center justify-center gap-1.5 rounded-[14px] border border-border/45 bg-accent-soft px-3.5 text-button-primary font-bold text-accent transition-all duration-200 hover:bg-accent hover:text-on-accent group-hover:bg-accent group-hover:text-on-accent active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
      >
        Xem hồ sơ ↗
      </Link>
      <div className={`flex flex-wrap items-center gap-2 ${onWithdraw ? 'justify-between' : 'justify-end'}`}>
        {onWithdraw && (
          <button
            type="button"
            className={`${utilityBtn} border border-border/40 bg-bg text-text-secondary hover:bg-accent-soft hover:text-accent`}
            onClick={onWithdraw}
          >
            <img
              src="/images/household/stitch/account-delete-shield.svg"
              alt=""
              width={15}
              height={15}
              loading="lazy"
              aria-hidden="true"
              className="shrink-0 opacity-75"
            />
            Rút đồng thuận
          </button>
        )}
        <button
          type="button"
          className={`${utilityBtn} border border-danger/25 bg-danger-soft text-danger hover:bg-danger-soft/80`}
          onClick={onDelete}
        >
          <img
            src="/images/household/stitch/home-trash-muted.svg"
            alt=""
            width={15}
            height={15}
            loading="lazy"
            aria-hidden="true"
            className="shrink-0"
          />
          Xóa hồ sơ
        </button>
      </div>
    </div>
  );
}
