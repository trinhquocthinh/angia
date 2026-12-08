import { useSyncExternalStore, type RefObject } from 'react';

const MOBILE_QUERY = '(max-width: 767px)';
const DESKTOP_PLACEHOLDER = 'Nhập câu hỏi, ví dụ: quên mật khẩu, nhắc thuốc, che ảnh...';
const MOBILE_PLACEHOLDER = 'Tìm câu hỏi...';

function getMobileSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(MOBILE_QUERY).matches;
}

function getServerMobileSnapshot(): boolean {
  return false;
}

function subscribeMobileViewport(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

interface SupportSearchBarProps {
  query: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onClearQuery: () => void;
}

export function SupportSearchBar({ query, inputRef, onQueryChange, onClearQuery }: SupportSearchBarProps) {
  const isMobile = useSyncExternalStore(subscribeMobileViewport, getMobileSnapshot, getServerMobileSnapshot);

  return (
    <div className="support-search-box">
      <span className="support-search-icon" aria-hidden="true">
        <img
          className="support-icon-secondary"
          src="/images/help-center/search.svg"
          width={20}
          height={20}
          alt=""
          aria-hidden="true"
        />
      </span>
      <input
        ref={inputRef}
        className="support-search-input"
        type="search"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder={isMobile ? MOBILE_PLACEHOLDER : DESKTOP_PLACEHOLDER}
        aria-label="Tìm kiếm câu hỏi trong Trung tâm trợ giúp"
      />
      {query.trim().length > 0 && (
        <button
          className="support-search-clear"
          type="button"
          onClick={onClearQuery}
          aria-label="Xóa từ khóa"
        >
          <img
            className="support-icon-muted"
            src="/images/help-center/close.svg"
            width={18}
            height={18}
            alt=""
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  );
}
