import { useMemo, useRef, useState } from 'react';
import { filterSupportFaqs } from '../../application/filterSupportFaqs';
import {
  SUPPORT_FAQ_TOPICS,
  SUPPORT_QUICK_TAGS,
  SUPPORT_TOTAL_FAQ_COUNT,
} from '../../content/supportFaqContent';
import type { SupportFaqTopic, SupportTopicFilter } from '../../domain/supportTypes';
import { SupportBoundaryNotice } from './SupportBoundaryNotice';
import { SupportCompanionCards } from './SupportCompanionCards';
import { SupportFaqList } from './SupportFaqList';
import { SupportHero } from './SupportHero';
import { SupportTopicGrid } from './SupportTopicGrid';
import './support.css';

interface SupportPageViewProps {
  initialTopic?: SupportTopicFilter;
  initialQuery?: string;
}

function collectInitialOpenIds(
  topics: readonly SupportFaqTopic[],
  initialTopic: SupportTopicFilter,
  initialQuery: string,
): Set<string> {
  if (initialQuery.trim().length > 0) {
    const matched = filterSupportFaqs(topics, initialTopic, initialQuery);
    return new Set(matched.flatMap((topic) => topic.items.map((item) => item.id)));
  }
  return new Set(
    topics.flatMap((topic) => topic.items.filter((item) => item.defaultOpen).map((item) => item.id)),
  );
}

function mergeMatchingOpenIds(
  current: ReadonlySet<string>,
  topicFilter: SupportTopicFilter,
  searchValue: string,
): Set<string> {
  if (!searchValue.trim()) return new Set(current);
  const next = new Set(current);
  for (const topic of filterSupportFaqs(SUPPORT_FAQ_TOPICS, topicFilter, searchValue)) {
    for (const item of topic.items) next.add(item.id);
  }
  return next;
}

function toggleOpenId(current: ReadonlySet<string>, itemId: string): Set<string> {
  const next = new Set(current);
  if (next.has(itemId)) next.delete(itemId);
  else next.add(itemId);
  return next;
}

export function SupportPageView({ initialTopic = 'all', initialQuery = '' }: SupportPageViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<SupportTopicFilter>(initialTopic);
  const [query, setQuery] = useState(initialQuery);
  const [openIds, setOpenIds] = useState<Set<string>>(() =>
    collectInitialOpenIds(SUPPORT_FAQ_TOPICS, initialTopic, initialQuery),
  );

  const filteredTopics = useMemo(
    () => filterSupportFaqs(SUPPORT_FAQ_TOPICS, selectedTopic, query),
    [selectedTopic, query],
  );

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setOpenIds((current) => mergeMatchingOpenIds(current, selectedTopic, nextQuery));
  };

  const handleSelectQuickTag = (tagQuery: string) => {
    setSelectedTopic('all');
    setQuery(tagQuery);
    setOpenIds((current) => mergeMatchingOpenIds(current, 'all', tagQuery));
    inputRef.current?.focus();
  };

  const handleSelectTopic = (nextTopic: SupportTopicFilter) => {
    setSelectedTopic(nextTopic);
    setOpenIds((current) => mergeMatchingOpenIds(current, nextTopic, query));
  };

  const handleClearQuery = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  return (
    <div className="support-page">
      <SupportHero
        query={query}
        quickTags={SUPPORT_QUICK_TAGS}
        inputRef={inputRef}
        onQueryChange={handleQueryChange}
        onSelectQuickTag={handleSelectQuickTag}
        onClearQuery={handleClearQuery}
      />
      <SupportTopicGrid
        topics={SUPPORT_FAQ_TOPICS}
        totalCount={SUPPORT_TOTAL_FAQ_COUNT}
        selectedTopic={selectedTopic}
        onSelectTopic={handleSelectTopic}
      />
      <SupportFaqList
        topics={filteredTopics}
        openIds={openIds}
        onToggleItem={(itemId) => setOpenIds((current) => toggleOpenId(current, itemId))}
      />
      <SupportCompanionCards />
      <SupportBoundaryNotice />
    </div>
  );
}
