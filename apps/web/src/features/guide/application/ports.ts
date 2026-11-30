export interface GuideTourRepository {
  completeOnboarding(csrfToken: string): Promise<void>;
}
