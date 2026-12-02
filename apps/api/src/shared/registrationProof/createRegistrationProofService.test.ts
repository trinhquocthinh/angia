import { createHash } from 'node:crypto';
import { createChallenge, solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';
import type { Payload } from 'altcha-lib';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createRegistrationProofService } from './createRegistrationProofService.js';

const secret = 'registration-proof-test-secret-32-characters';
let proof: Payload;

beforeAll(async () => {
  const service = createRegistrationProofService({ secret, consume: async () => true });
  const challenge = await service.issue();
  const solution = await solveChallenge({ challenge, deriveKey });
  if (!solution) throw new Error('Không giải được thử thách PoW');
  proof = JSON.parse(JSON.stringify({ challenge, solution })) as Payload;
});

describe('createRegistrationProofService', () => {
  it('bắt buộc secret độc lập ít nhất 32 ký tự', () => {
    expect(() => createRegistrationProofService({ secret: '', consume: async () => true })).toThrow();
    expect(() =>
      createRegistrationProofService({ secret: 'x'.repeat(31), consume: async () => true }),
    ).toThrow();
  });

  it('cấp thử thách SHA-256 có chữ ký, purpose, jti ngẫu nhiên và TTL 120 giây', async () => {
    const now = new Date();
    const service = createRegistrationProofService({ secret, now: () => now, consume: async () => true });
    const first = await service.issue();
    const second = await service.issue();
    expect(first.parameters).toMatchObject({
      algorithm: 'SHA-256',
      cost: 1,
      keyLength: 32,
      keyPrefix: '000',
      expiresAt: Math.floor(now.getTime() / 1000) + 120,
      data: { purpose: 'register' },
    });
    expect(first.signature).toMatch(/^[a-f0-9]{64}$/);
    expect(first.parameters.data?.jti).toMatch(/^[a-f0-9]{32}$/);
    expect(second.parameters.data?.jti).not.toBe(first.parameters.data?.jti);
  });

  it('xác minh lời giải thật và chỉ lưu hash jti cùng thời hạn', async () => {
    const consume = vi.fn(async () => true);
    const service = createRegistrationProofService({ secret, consume });
    await expect(service.verifyAndConsume(proof)).resolves.toBe(true);
    expect(consume).toHaveBeenCalledExactlyOnceWith(
      createHash('sha256').update(String(proof.challenge.parameters.data?.jti)).digest('hex'),
      new Date(proof.challenge.parameters.expiresAt! * 1000),
    );
  });

  it('cùng proof đồng thời chỉ một lần tiêu thụ thành công', async () => {
    const used = new Set<string>();
    const service = createRegistrationProofService({
      secret,
      consume: async (hash) => {
        if (used.has(hash)) return false;
        used.add(hash);
        return true;
      },
    });
    expect(
      (await Promise.all([service.verifyAndConsume(proof), service.verifyAndConsume(proof)])).sort(),
    ).toEqual([false, true]);
  });

  it('từ chối tại đúng hạn hết hiệu lực trước khi tiêu thụ', async () => {
    const consume = vi.fn(async () => true);
    const now = () => new Date(proof.challenge.parameters.expiresAt! * 1000);
    await expect(
      createRegistrationProofService({ secret, now, consume }).verifyAndConsume(proof),
    ).resolves.toBe(false);
    expect(consume).not.toHaveBeenCalled();
  });

  it.each([
    ['thiếu proof', () => undefined],
    ['proof dạng chuỗi', () => 'x'.repeat(100_000)],
    [
      'thiếu chữ ký',
      (p: Payload) => {
        delete p.challenge.signature;
        return p;
      },
    ],
    [
      'chữ ký giả',
      (p: Payload) => {
        p.challenge.signature = '0'.repeat(64);
        return p;
      },
    ],
    [
      'metadata bị sửa',
      (p: Payload) => {
        p.challenge.parameters.data!.jti = '0'.repeat(32);
        return p;
      },
    ],
    [
      'sai purpose',
      (p: Payload) => {
        p.challenge.parameters.data!.purpose = 'login';
        return p;
      },
    ],
    [
      'thiếu expiry',
      (p: Payload) => {
        delete p.challenge.parameters.expiresAt;
        return p;
      },
    ],
    [
      'đổi algorithm',
      (p: Payload) => {
        p.challenge.parameters.algorithm = 'ARGON2ID';
        return p;
      },
    ],
    [
      'cost cực lớn',
      (p: Payload) => {
        p.challenge.parameters.cost = 1e12;
        return p;
      },
    ],
    [
      'keyLength cực lớn',
      (p: Payload) => {
        p.challenge.parameters.keyLength = 1e12;
        return p;
      },
    ],
    [
      'counter vượt uint32',
      (p: Payload) => {
        p.solution.counter = 2 ** 32;
        return p;
      },
    ],
    [
      'counter âm',
      (p: Payload) => {
        p.solution.counter = -1;
        return p;
      },
    ],
    [
      'nonce cực dài',
      (p: Payload) => {
        p.challenge.parameters.nonce = 'a'.repeat(100_000);
        return p;
      },
    ],
    [
      'lời giải sai',
      (p: Payload) => {
        p.solution.derivedKey = '0'.repeat(64);
        return p;
      },
    ],
    [
      'thêm tham số',
      (p: Payload) => ({
        ...p,
        challenge: { ...p.challenge, parameters: { ...p.challenge.parameters, memoryCost: 1e12 } },
      }),
    ],
  ])('từ chối %s và không tiêu thụ', async (_name, mutate) => {
    const consume = vi.fn(async () => true);
    const invalid = mutate(structuredClone(proof));
    await expect(createRegistrationProofService({ secret, consume }).verifyAndConsume(invalid)).resolves.toBe(
      false,
    );
    expect(consume).not.toHaveBeenCalled();
  });

  it('từ chối expiry được ký hợp lệ nhưng vượt thời hạn cho phép', async () => {
    const challenge = await createChallenge({
      algorithm: 'SHA-256',
      cost: 1,
      keyLength: 32,
      keyPrefix: '000',
      deriveKey,
      hmacSignatureSecret: secret,
      expiresAt: new Date(Date.now() + 3600_000),
      data: { purpose: 'register', jti: 'a'.repeat(32) },
    });
    const consume = vi.fn(async () => true);
    await expect(
      createRegistrationProofService({ secret, consume }).verifyAndConsume({
        challenge,
        solution: proof.solution,
      }),
    ).resolves.toBe(false);
    expect(consume).not.toHaveBeenCalled();
  });

  it('truyền lỗi store lên trên để route trả 503', async () => {
    const service = createRegistrationProofService({
      secret,
      consume: async () => {
        throw new Error('store offline');
      },
    });
    await expect(service.verifyAndConsume(proof)).rejects.toThrow('store offline');
  });

  it.each(['absent', 'undefined'])('chấp nhận lời giải không có thời gian đo (%s)', async (mode) => {
    const withoutTime = structuredClone(proof);
    delete withoutTime.solution.time;
    const solution =
      mode === 'undefined' ? { ...withoutTime.solution, time: undefined } : withoutTime.solution;
    const service = createRegistrationProofService({ secret, consume: async () => true });
    await expect(service.verifyAndConsume({ ...withoutTime, solution })).resolves.toBe(true);
  });
});
