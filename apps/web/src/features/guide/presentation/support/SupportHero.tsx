import type { RefObject } from 'react';
import type { SupportQuickTag } from '../../domain/supportTypes';
import { SupportSearchBar } from './SupportSearchBar';
import './support-hero.css';

interface SupportHeroProps {
  query: string;
  quickTags: readonly SupportQuickTag[];
  inputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onSelectQuickTag: (query: string) => void;
  onClearQuery: () => void;
}

export function SupportHero({
  query,
  quickTags,
  inputRef,
  onQueryChange,
  onSelectQuickTag,
  onClearQuery,
}: SupportHeroProps) {
  return (
    <section className="support-hero" aria-labelledby="support-hero-heading">
      <span className="support-hero-kicker">
        <img
          className="support-icon-accent"
          src="/images/help-center/help-circle.svg"
          width={16}
          height={16}
          alt=""
          aria-hidden="true"
        />
        Hỗ trợ sử dụng ứng dụng
      </span>
      <h1 id="support-hero-heading" className="support-hero-title">
        Trung tâm trợ giúp
      </h1>
      <p className="support-hero-desc">
        <span className="support-text-desktop">
          Tìm nhanh câu trả lời cho các thắc mắc về tài khoản, hồ sơ gia đình, nhắc uống thuốc, tải giấy tờ và
          quyền dữ liệu trên AN GEN.
        </span>
        <span className="support-text-mobile">
          Tìm nhanh cách dùng tài khoản, hồ sơ gia đình, nhắc thuốc và giấy tờ.
        </span>
      </p>
      <SupportSearchBar
        query={query}
        inputRef={inputRef}
        onQueryChange={onQueryChange}
        onClearQuery={onClearQuery}
      />
      <div className="support-quick-tags">
        <span className="support-quick-tags-label">Gợi ý tìm nhanh:</span>
        {quickTags.map((tag) => (
          <button
            key={tag.label}
            className="support-quick-tag"
            type="button"
            onClick={() => onSelectQuickTag(tag.query)}
          >
            {tag.label}
          </button>
        ))}
      </div>
    </section>
  );
}
