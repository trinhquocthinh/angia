// SPEC-012 & Tech Spec §11.1 (normalize_v1): NFKC -> NFD -> bỏ \p{Mn} -> đ/Đ -> d -> thường -> bỏ \p{Cf} -> gộp khoảng trắng.
export function normalizeName(name: string): string {
  return name
    .normalize('NFKC')
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\p{Cf}/gu, '')
    .trim()
    .replace(/\s+/g, ' ');
}
