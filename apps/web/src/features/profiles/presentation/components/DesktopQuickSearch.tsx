import { lazy, Suspense, useRef } from 'react';
import { SearchGlyph } from '@src/shared/ui/SearchGlyph';
import type { HealthProfile } from '../../application/ports';
import { DesktopQuickSearchCue } from './DesktopQuickSearchCue';
import { useDesktopQuickSearch } from './useDesktopQuickSearch';
import './desktop-quick-search.css';
import './desktop-quick-search-cards.css';
import './desktop-quick-search-profiles.css';

// Bảng kết quả chỉ tải khi mở để giữ ngân sách 200 KB gói đầu (NFR-1).
const DesktopQuickSearchPanel = lazy(() =>
  import('./DesktopQuickSearchPanel').then((module) => ({ default: module.DesktopQuickSearchPanel })),
);

type Props = {
  profiles: HealthProfile[];
  pendingCount?: number | undefined;
  showToday?: boolean | undefined;
};

// Ô tìm kiếm kiêm bảng đi nhanh trên header desktop theo phương án C.
export function DesktopQuickSearch({ profiles, pendingCount, showToday = true }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipFocusOpen = useRef(false);
  const search = useDesktopQuickSearch(profiles, showToday, { containerRef, inputRef, skipFocusOpen });

  return (
    <div
      ref={containerRef}
      className="quick-search-anchor"
      onKeyDown={search.onContainerKeyDown}
      onBlur={search.onContainerBlur}
    >
      <div className="quick-search-shell" data-open={search.open || undefined}>
        <span className="quick-search-icon-slot" aria-hidden="true">
          <SearchGlyph />
        </span>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Tìm hồ sơ thành viên"
          aria-expanded={search.open}
          aria-controls={search.filtering ? search.listId : search.panelId}
          aria-autocomplete="list"
          aria-activedescendant={search.activeOption}
          value={search.query}
          placeholder="Tìm kiếm hồ sơ thành viên…"
          className="quick-search-input"
          onFocus={search.onInputFocus}
          onClick={() => search.setOpen(true)}
          onChange={(event) => search.onInputChange(event.target.value)}
          onKeyDown={search.onInputKeyDown}
        />
        <DesktopQuickSearchCue
          open={search.open}
          panelId={search.panelId}
          itemCount={search.items.length}
          pendingCount={pendingCount}
          onToggle={search.onToggleCue}
        />
      </div>
      {search.open && (
        <Suspense fallback={null}>
          <DesktopQuickSearchPanel {...search.panelProps} pendingCount={pendingCount} />
        </Suspense>
      )}
    </div>
  );
}
