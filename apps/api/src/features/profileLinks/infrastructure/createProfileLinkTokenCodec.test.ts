import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createProfileLinkTokenCodec } from './createProfileLinkTokenCodec.js';

describe('Token link liên kết hồ sơ', () => {
  it('mã hóa phạm vi, ngẫu nhiên mỗi lần và từ chối token sửa đổi hoặc sai khóa', () => {
    const codec = createProfileLinkTokenCodec('a'.repeat(48));
    const claims = { familyId: randomUUID(), profileId: randomUUID(), invitationId: randomUUID() };
    const token = codec.issue(claims);
    expect(codec.verify(token)).toEqual({ ...claims, role: 'member' });
    expect(codec.issue(claims)).not.toBe(token);
    expect(token).not.toContain(claims.familyId);
    expect(codec.hash(token)).toMatch(/^[a-f0-9]{64}$/);
    const parts = token.split('.');
    parts[1] = `${parts[1]![0] === 'A' ? 'B' : 'A'}${parts[1]!.slice(1)}`;
    expect(codec.verify(parts.join('.'))).toBeNull();
    expect(createProfileLinkTokenCodec('b'.repeat(48)).verify(token)).toBeNull();
    for (const invalid of ['', 'v1.bogus', token + '=', 'x'.repeat(5000)]) {
      expect(codec.verify(invalid)).toBeNull();
    }
  });

  it('SPEC-040: mã hóa kèm role (member/main) và tương thích ngược token cũ không có role -> member', () => {
    const codec = createProfileLinkTokenCodec('a'.repeat(48));
    const base = { familyId: randomUUID(), profileId: randomUUID(), invitationId: randomUUID() };
    const mainToken = codec.issue({ ...base, role: 'main' } as Parameters<typeof codec.issue>[0]);
    expect(codec.verify(mainToken)).toEqual({ ...base, role: 'main' });
    const defaultToken = codec.issue(base);
    expect(codec.verify(defaultToken)).toEqual({ ...base, role: 'member' });
  });
});
