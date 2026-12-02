// Các lớp lỗi mật mã chuyên biệt cho dữ liệu sức khỏe (SPEC-086, SPEC-087).

export class EncryptionConfigError extends Error {
  readonly code = 'ERR_ENCRYPTION_CONFIG';
  constructor(message: string) {
    super(message);
    this.name = 'EncryptionConfigError';
  }
}

export class EncryptionKeyUnavailableError extends Error {
  readonly code = 'ERR_ENCRYPTION_KEY_UNAVAILABLE';
  constructor(message: string) {
    super(message);
    this.name = 'EncryptionKeyUnavailableError';
  }
}

export class EncryptionIntegrityError extends Error {
  readonly code = 'ERR_ENCRYPTION_INTEGRITY';
  constructor(message: string) {
    super(message);
    this.name = 'EncryptionIntegrityError';
  }
}
