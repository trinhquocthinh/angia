type SupportTopicId = 'account' | 'family' | 'meds' | 'docs' | 'privacy';

export type SupportTopicFilter = 'all' | SupportTopicId;

export type SupportTextSegment = string | { readonly strong: string };

export interface SupportFaqItem {
  readonly id: string;
  readonly question: string;
  readonly mobileQuestion?: string;
  readonly answer: readonly SupportTextSegment[];
  readonly mobileAnswer?: readonly SupportTextSegment[];
  readonly defaultOpen?: boolean;
}

export interface SupportFaqTopic {
  readonly id: SupportTopicId;
  readonly title: string;
  readonly hint: string;
  readonly mobileHint?: string;
  readonly iconSrc: string;
  readonly items: readonly SupportFaqItem[];
}

export interface SupportQuickTag {
  readonly label: string;
  readonly query: string;
}

export function supportSegmentsToPlainText(segments: readonly SupportTextSegment[]): string {
  return segments.map((segment) => (typeof segment === 'string' ? segment : segment.strong)).join('');
}
