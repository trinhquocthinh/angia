import type { SupportFaqTopic, SupportTopicFilter } from '../../domain/supportTypes';
import './support-topics.css';

interface SupportTopicGridProps {
  topics: readonly SupportFaqTopic[];
  totalCount: number;
  selectedTopic: SupportTopicFilter;
  onSelectTopic: (topic: SupportTopicFilter) => void;
}

function SupportTopicCard({
  topic,
  isSelected,
  onSelect,
}: {
  topic: SupportFaqTopic;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`support-topic-card${isSelected ? ' is-selected' : ''}`}
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
    >
      <span className="support-topic-icon" aria-hidden="true">
        <img
          className={isSelected ? 'support-icon-on-accent' : 'support-icon-accent'}
          src={topic.iconSrc}
          width={20}
          height={20}
          alt=""
          aria-hidden="true"
        />
      </span>
      <span className="support-topic-count">
        <span className="support-text-desktop">{topic.items.length} câu</span>
        <span className="support-text-mobile">{topic.items.length}</span>
      </span>
      <span className="support-topic-title">{topic.title}</span>
      <span className="support-topic-hint">
        {topic.mobileHint ? (
          <>
            <span className="support-text-desktop">{topic.hint}</span>
            <span className="support-text-mobile">{topic.mobileHint}</span>
          </>
        ) : (
          topic.hint
        )}
      </span>
    </button>
  );
}

export function SupportTopicGrid({
  topics,
  totalCount,
  selectedTopic,
  onSelectTopic,
}: SupportTopicGridProps) {
  return (
    <section className="support-section support-section-topics" aria-labelledby="support-topics-heading">
      <div className="support-section-head">
        <h2 id="support-topics-heading" className="support-section-title">
          <span className="support-text-desktop">Chọn theo chủ đề</span>
          <span className="support-text-mobile">Chủ đề hỗ trợ</span>
        </h2>
        <button
          className={`support-reset-btn${selectedTopic === 'all' ? ' is-active' : ''}`}
          type="button"
          aria-pressed={selectedTopic === 'all'}
          onClick={() => onSelectTopic('all')}
        >
          <span className="support-text-desktop">Tất cả ({totalCount} câu)</span>
          <span className="support-text-mobile">Tất cả</span>
        </button>
      </div>
      <div className="support-topic-grid">
        {topics.map((topic) => (
          <SupportTopicCard
            key={topic.id}
            topic={topic}
            isSelected={selectedTopic === topic.id}
            onSelect={() => onSelectTopic(topic.id)}
          />
        ))}
      </div>
    </section>
  );
}
