export type GuideViewport = 'desktop' | 'mobile';

export type GuideScreenshotSlug =
  'today' | 'profiles' | 'profile-directory' | 'upload' | 'review' | 'household' | 'my-profile' | 'account';

export interface GuideCallout {
  tone: 'warning' | 'info';
  title: string;
  body: string;
  note?: string;
}

export interface GuideHighlight {
  label: string;
  detail: string;
}

export interface GuideStep {
  id: string;
  title: string;
  summary: string;
  screenshotSlug: GuideScreenshotSlug;
  screenshotLabel: string;
  screenshotAlt: string;
  tip?: string;
}

export interface GuideSection {
  id: string;
  badge: string;
  meta: string;
  tocTitle: string;
  tocSubtitle: string;
  tocTone?: 'default' | 'warning';
  title: string;
  description: string;
  highlights?: readonly GuideHighlight[];
  callout?: GuideCallout;
  steps: readonly GuideStep[];
}
