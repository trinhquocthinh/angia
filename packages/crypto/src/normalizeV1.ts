// Chuẩn hóa chuỗi cho Blind Index v1 (Tech Spec §11.1, TC-957).

export function normalizeV1(input: string): string {
  return input
    .normalize('NFKC')
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\p{Cf}/gu, '')
    .trim()
    .replace(/\s+/g, ' ');
}
