export class RegistrationQuotaExceeded extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('registration_quota_exceeded');
    this.name = 'RegistrationQuotaExceeded';
  }
}
