import { createCipheriv, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { EncryptionIntegrityError, EncryptionKeyUnavailableError } from './errors.js';
import { loadHealthMasterKeys } from './loadHealthMasterKeys.js';
import { openQueueMailText, sealQueueMailText } from './queueMailCrypto.js';

const key1 = Buffer.alloc(32, 0x11).toString('base64');
const key2 = Buffer.alloc(32, 0x22).toString('base64');

describe('queueMailCrypto (TC-960 / SPEC-088)', () => {
  it('TC-960: bọc và mở nội dung email bằng KEK_queue, sinh IV khác nhau mỗi lần', () => {
    const ring = loadHealthMasterKeys({ masterKeysEnv: `k1:${key1}` });
    const message = {
      to: 'reader@example.test',
      subject: 'Đặt lại mật khẩu AN GIA',
      text: 'Mở https://angia.example/reset-password#token=secret_token_960',
    };

    const sealedA = sealQueueMailText(ring, message);
    const sealedB = sealQueueMailText(ring, message);

    expect(sealedA).toMatch(/^qmail1\.k1\.[A-Za-z0-9_-]{38,}$/);
    expect(sealedB).toMatch(/^qmail1\.k1\.[A-Za-z0-9_-]{38,}$/);
    expect(sealedA).not.toBe(sealedB);
    expect(sealedA).not.toContain('secret_token_960');
    expect(sealedA).not.toContain('#token=');
    expect(openQueueMailText(ring, { to: message.to, subject: message.subject, sealedText: sealedA })).toBe(
      message.text,
    );
  });

  it('TC-960: hỗ trợ xoay vòng KEK (k1 -> k2,k1) và tách biệt với KEK_wrap', () => {
    const ringV1 = loadHealthMasterKeys({ masterKeysEnv: `k1:${key1}` });
    const rotated = loadHealthMasterKeys({ masterKeysEnv: `k2:${key2},k1:${key1}` });
    const message = {
      to: 'reader@example.test',
      subject: 'Xác minh email AN GIA',
      text: 'https://angia.example/verify-email#token=abc123',
    };

    const sealedV1 = sealQueueMailText(ringV1, message);
    const sealedV2 = sealQueueMailText(rotated, message);

    expect(sealedV1.startsWith('qmail1.k1.')).toBe(true);
    expect(sealedV2.startsWith('qmail1.k2.')).toBe(true);
    expect(
      openQueueMailText(rotated, { to: message.to, subject: message.subject, sealedText: sealedV1 }),
    ).toBe(message.text);

    // Ciphertext bọc nhầm bằng wrapKey thay vì queueKey phải bị từ chối.
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', ringV1.active.wrapKey, iv, { authTagLength: 16 });
    cipher.setAAD(Buffer.from(JSON.stringify(['angia:queue-mail:v1', message.to, message.subject, 'k1'])));
    const encrypted = Buffer.concat([cipher.update(message.text, 'utf8'), cipher.final()]);
    const wrongDomain = `qmail1.k1.${Buffer.concat([iv, encrypted, cipher.getAuthTag()]).toString('base64url')}`;

    expect(() =>
      openQueueMailText(ringV1, { to: message.to, subject: message.subject, sealedText: wrongDomain }),
    ).toThrow(EncryptionIntegrityError);
  });

  it('TC-960: từ chối khi tráo người nhận/chủ đề (AAD), giả mạo ciphertext hoặc thiếu kek_id (không lộ PII)', () => {
    const ring = loadHealthMasterKeys({ masterKeysEnv: `k1:${key1}` });
    const sealedText = sealQueueMailText(ring, {
      to: 'victim@example.test',
      subject: 'Đặt lại mật khẩu AN GIA',
      text: 'https://angia.example/reset-password#token=topsecret960',
    });

    for (const tampered of [
      { to: 'attacker@example.test', subject: 'Đặt lại mật khẩu AN GIA', sealedText },
      { to: 'victim@example.test', subject: 'Chủ đề khác', sealedText },
      {
        to: 'victim@example.test',
        subject: 'Đặt lại mật khẩu AN GIA',
        sealedText: `${sealedText.slice(0, -1)}${sealedText.endsWith('A') ? 'B' : 'A'}`,
      },
      { to: 'victim@example.test', subject: 'Đặt lại mật khẩu AN GIA', sealedText: 'qmail1.k1.invalid' },
    ]) {
      try {
        openQueueMailText(ring, tampered);
        expect.fail('Expected EncryptionIntegrityError');
      } catch (error) {
        expect(error).toBeInstanceOf(EncryptionIntegrityError);
        const msg = (error as Error).message;
        expect(msg).not.toContain('victim@example.test');
        expect(msg).not.toContain('attacker@example.test');
        expect(msg).not.toContain('topsecret960');
      }
    }

    const otherRing = loadHealthMasterKeys({ masterKeysEnv: `k2:${key2}` });
    expect(() =>
      openQueueMailText(otherRing, {
        to: 'victim@example.test',
        subject: 'Đặt lại mật khẩu AN GIA',
        sealedText,
      }),
    ).toThrow(EncryptionKeyUnavailableError);
  });
});
