import { expect, it } from 'vitest';
import { prepareHouseholdCreation } from './prepareHouseholdCreation';
it('chuẩn hóa tên, năm sinh và giữ token lời mời', () => {
  expect(prepareHouseholdCreation({ name: ' Nhà Lan ', birthYear: '1985' }, 'token')).toEqual({
    name: 'Nhà Lan',
    birthYear: 1985,
    invitationToken: 'token',
  });
});
it('lỗi có đúng tên trường để hiển thị tại form', () => {
  expect(prepareHouseholdCreation({ name: ' ', birthYear: '' })).toMatchObject({
    field: 'name',
    error: 'Vui lòng nhập tên nhà.',
  });
  expect(prepareHouseholdCreation({ name: 'Nhà', birthYear: '' })).toMatchObject({
    field: 'birthYear',
    error: 'Nhập năm sinh 4 chữ số, ví dụ 1985.',
  });
});
