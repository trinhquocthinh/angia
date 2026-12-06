type Props = {
  open: boolean;
  panelId: string;
  itemCount: number;
  pendingCount?: number | undefined;
  onToggle: () => void;
};

// Nút gợi ý bên phải ô tìm kiếm desktop ("4 mục" + chấm chờ duyệt / "Đang mở").
export function DesktopQuickSearchCue({ open, panelId, itemCount, pendingCount, onToggle }: Props) {
  const hasPending = pendingCount !== undefined && pendingCount > 0;
  return (
    <button
      type="button"
      className="quick-search-cue"
      aria-expanded={open}
      aria-controls={panelId}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
    >
      <span className="quick-search-cue-pill">
        <span>{open ? 'Đang mở' : `${itemCount} mục`}</span>
        {!open && hasPending && (
          <span className="quick-search-warn-dot">
            <span aria-hidden="true">{pendingCount}</span>
            <span className="sr-only">, {pendingCount} giấy tờ chờ duyệt</span>
          </span>
        )}
        <span className="quick-search-cue-chevron" data-open={open || undefined} aria-hidden="true" />
      </span>
    </button>
  );
}
