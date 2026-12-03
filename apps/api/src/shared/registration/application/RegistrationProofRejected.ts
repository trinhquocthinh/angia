export class RegistrationProofRejected extends Error {
  constructor(readonly code: 'ERR_FORBIDDEN' | 'ERR_AUTH_UNAVAILABLE') {
    super(code);
    this.name = 'RegistrationProofRejected';
  }
}
