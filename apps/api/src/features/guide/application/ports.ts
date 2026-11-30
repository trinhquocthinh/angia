export interface GuideRepository {
  completeOnboarding(accountId: string, now: Date): Promise<void>;
}

export interface GuideDependencies {
  repository: GuideRepository;
  now?: () => Date;
}
