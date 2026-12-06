export class ProfileRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly fields: string[] = [],
  ) {
    super(message);
    this.name = 'ProfileRequestError';
  }
}
