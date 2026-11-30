const PREFIX = 'angia:onboarding-done:';

export function hasOnboardingFlag(accountId: string): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(`${PREFIX}${accountId}`) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingFlag(accountId: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(`${PREFIX}${accountId}`, '1');
  } catch {
    // Bỏ qua khi trình duyệt chặn sessionStorage.
  }
}
