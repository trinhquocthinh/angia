import type { SupportFaqItem, SupportFaqTopic, SupportTextSegment } from '../../domain/supportTypes';
import './support-faq.css';

interface SupportFaqListProps {
  topics: readonly SupportFaqTopic[];
  openIds: ReadonlySet<string>;
  onToggleItem: (itemId: string) => void;
}

function renderSupportSegments(segments: readonly SupportTextSegment[]) {
  return segments.map((segment, index) =>
    typeof segment === 'string' ? segment : <strong key={index}>{segment.strong}</strong>,
  );
}

function SupportFaqItemRow({
  item,
  isOpen,
  onToggle,
}: {
  item: SupportFaqItem;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <details className="support-faq-item" open={isOpen}>
      <summary
        onClick={(event) => {
          event.preventDefault();
          onToggle();
        }}
      >
        <span>
          {item.mobileQuestion ? (
            <>
              <span className="support-text-desktop">{item.question}</span>
              <span className="support-text-mobile">{item.mobileQuestion}</span>
            </>
          ) : (
            item.question
          )}
        </span>
        <span className="support-faq-chevron" aria-hidden="true">
          <img
            className="support-icon-accent"
            src="/images/help-center/chevron-down.svg"
            width={16}
            height={16}
            alt=""
            aria-hidden="true"
          />
        </span>
      </summary>
      <div className="support-faq-answer">
        {item.mobileAnswer ? (
          <>
            <span className="support-text-desktop">{renderSupportSegments(item.answer)}</span>
            <span className="support-text-mobile">{renderSupportSegments(item.mobileAnswer)}</span>
          </>
        ) : (
          renderSupportSegments(item.answer)
        )}
      </div>
    </details>
  );
}

export function SupportFaqList({ topics, openIds, onToggleItem }: SupportFaqListProps) {
  return (
    <section className="support-section" aria-labelledby="support-faq-heading">
      <div className="support-section-head">
        <h2 id="support-faq-heading" className="support-section-title">
          Câu hỏi thường gặp
        </h2>
      </div>

      {topics.length === 0 ? (
        <div className="support-empty-search" role="status">
          <span className="support-text-desktop">
            Không tìm thấy câu hỏi phù hợp với từ khóa vừa nhập. Bạn có thể thử từ ngắn hơn (như{' '}
            <em>mật khẩu</em>, <em>nhắc thuốc</em>) hoặc xem phần <strong>Hướng dẫn sử dụng</strong> bên dưới.
          </span>
          <span className="support-text-mobile">
            Không tìm thấy câu hỏi phù hợp. Hãy thử từ khóa ngắn hơn.
          </span>
        </div>
      ) : (
        <div className="support-faq-groups">
          {topics.map((topic) => (
            <div key={topic.id} className="support-faq-group">
              <div className="support-faq-group-head">
                <h3 className="support-faq-group-title">{topic.title}</h3>
                <span className="support-topic-count support-faq-group-count">{topic.items.length} câu</span>
              </div>
              {topic.items.map((item) => (
                <SupportFaqItemRow
                  key={item.id}
                  item={item}
                  isOpen={openIds.has(item.id)}
                  onToggle={() => onToggleItem(item.id)}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
