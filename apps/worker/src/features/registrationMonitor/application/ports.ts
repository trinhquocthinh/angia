export interface RegistrationMonitorRepository {
  countRecent(): Promise<number>;
  cleanup(): Promise<{ events: number; proofs: number }>;
}
export interface RegistrationNotifier {
  push(status: 'up' | 'down'): Promise<void>;
}
export interface RegistrationMonitorDependencies {
  repository: RegistrationMonitorRepository;
  notifier?: RegistrationNotifier;
}
