import { describe, expect, it } from 'vitest';
import { createHouseholdRequestSchema } from './createHouseholdRequestSchema.js';

describe('DTO tạo nhà SPEC-064', () => {
  it.each(['', ' ', 'a'.repeat(61)])('từ chối tên không hợp lệ %s', (name) => {
    expect(createHouseholdRequestSchema.safeParse({ birthYear: 1985, name }).success).toBe(false);
  });
  it('chấp nhận tên đã trim và token tuỳ chọn', () => {
    expect(
      createHouseholdRequestSchema.parse({ birthYear: 1985, name: ' Nhà Lan ', invitationToken: 'token' }),
    ).toEqual({
      name: 'Nhà Lan',
      birthYear: 1985,
      invitationToken: 'token',
    });
  });
  it('từ chối token rỗng và trường giả mạo quyền', () => {
    expect(
      createHouseholdRequestSchema.safeParse({ birthYear: 1985, name: 'Nhà', invitationToken: '' }).success,
    ).toBe(false);
    expect(
      createHouseholdRequestSchema.safeParse({ birthYear: 1985, name: 'Nhà', ownerAccountId: 'khác' })
        .success,
    ).toBe(false);
  });
});

it.each([undefined, 1899, 1985.5, '1985'])('từ chối năm sinh thiếu hoặc sai %s', (birthYear) => {
  expect(createHouseholdRequestSchema.safeParse({ name: 'Nhà', birthYear }).success).toBe(false);
});
