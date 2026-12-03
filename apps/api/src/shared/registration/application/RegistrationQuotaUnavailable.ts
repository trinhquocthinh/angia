export class RegistrationQuotaUnavailable extends Error {
  constructor() {
    super('registration_quota_unavailable');
    this.name = 'RegistrationQuotaUnavailable';
  }
}
