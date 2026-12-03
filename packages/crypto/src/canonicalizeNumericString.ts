// Chuẩn hóa chuỗi số thập phân trước khi mã hóa cột numeric (Tech Spec §11.1).

const DECIMAL_RE = /^(-)?(\d+)(?:\.(\d+))?$/;

export function canonicalizeNumericString(value: string | number): string {
  const raw = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : value.trim();
  const match = DECIMAL_RE.exec(raw);
  if (!match) {
    throw new RangeError('Giá trị số không hợp lệ để chuẩn hóa mã hóa.');
  }
  const sign = match[1] ?? '';
  const intPart = match[2]!.replace(/^0+(?=\d)/, '');
  const fracPart = (match[3] ?? '').replace(/0+$/, '');
  const normalized = fracPart.length > 0 ? `${intPart}.${fracPart}` : intPart;
  if (normalized === '0') {
    return '0';
  }
  return `${sign}${normalized}`;
}
