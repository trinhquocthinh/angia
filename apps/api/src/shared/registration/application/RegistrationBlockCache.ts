export interface RegistrationBlockCache {
  get(key: string): number | null;
  block(key: string, retryAfterSeconds: number): void;
}
