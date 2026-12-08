import {
  supportSegmentsToPlainText,
  type SupportFaqItem,
  type SupportFaqTopic,
  type SupportTopicFilter,
} from '../domain/supportTypes';

function normalizeSupportSearchText(input: string): string {
  return input
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function matchesSupportQuery(item: SupportFaqItem, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const parts = [item.question, supportSegmentsToPlainText(item.answer)];
  if (item.mobileQuestion) parts.push(item.mobileQuestion);
  if (item.mobileAnswer) parts.push(supportSegmentsToPlainText(item.mobileAnswer));
  return normalizeSupportSearchText(parts.join(' ')).includes(normalizedQuery);
}

export function filterSupportFaqs(
  topics: readonly SupportFaqTopic[],
  selectedTopic: SupportTopicFilter,
  query: string,
): SupportFaqTopic[] {
  const normalizedQuery = normalizeSupportSearchText(query);
  const filtered: SupportFaqTopic[] = [];

  for (const topic of topics) {
    if (selectedTopic !== 'all' && topic.id !== selectedTopic) continue;
    const matchedItems = normalizedQuery
      ? topic.items.filter((item) => matchesSupportQuery(item, normalizedQuery))
      : topic.items;
    if (matchedItems.length > 0) {
      filtered.push({ ...topic, items: matchedItems });
    }
  }

  return filtered;
}
