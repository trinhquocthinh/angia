export function prepareHouseholdBirthYear(
  value: string,
  now = new Date(),
): { birthYear: number } | { error: string } {
  const currentYear = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(now),
  );
  const birthYear = Number(value);
  if (!/^\d{4}$/.test(value) || birthYear < 1900 || birthYear > currentYear)
    return { error: 'Nhập năm sinh 4 chữ số, ví dụ 1985.' };
  return { birthYear };
}
