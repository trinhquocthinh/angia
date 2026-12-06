import { expect, it } from 'vitest';
import { prepareHouseholdBirthYear } from './prepareHouseholdBirthYear';
it.each(['', '85', '1985.5', '1899', '2027', '1e03', '１９８５'])('từ chối năm sinh %s', (value) => {
  expect(prepareHouseholdBirthYear(value, new Date('2026-12-01'))).toEqual({
    error: 'Nhập năm sinh 4 chữ số, ví dụ 1985.',
  });
});
it('chấp nhận năm sinh 4 chữ số theo năm tại Việt Nam', () => {
  expect(prepareHouseholdBirthYear('1985', new Date('2026-12-01'))).toEqual({ birthYear: 1985 });
  expect(prepareHouseholdBirthYear('2027', new Date('2026-12-31T17:00:00Z'))).toEqual({ birthYear: 2027 });
  expect(prepareHouseholdBirthYear('1900', new Date('2026-12-01'))).toEqual({ birthYear: 1900 });
});
