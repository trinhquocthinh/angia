import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createApiLogger } from './createApiLogger.js';

describe('Logger pino redact bí mật và header nhạy cảm (SPEC-088 / TC-961)', () => {
  it('TC-961: che cookie, set-cookie, authorization, x-csrf-token, token, password và sealedText', () => {
    const chunks: string[] = [];
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(chunk.toString());
        callback();
      },
    });
    const logger = createApiLogger({ LOG_LEVEL: 'info', STACK: 'dev' }, stream);
    const canaryCookie = '__Host-angia_session=secret-sid-961.sig';
    const canaryAuth = 'Bearer super-secret-jwt-961';
    const canaryCsrf = 'csrf-secret-value-961';
    const canaryPassword = 'PlainPassword#961!';
    const canarySealed = 'qmail1.k1.sealedSecretPayload961';

    logger.error(
      {
        req: {
          headers: {
            cookie: canaryCookie,
            authorization: canaryAuth,
            'x-csrf-token': canaryCsrf,
          },
        },
        res: {
          headers: {
            'set-cookie': [`angia_session=${canaryCookie}`],
          },
        },
        token: 'raw-token-961',
        password: canaryPassword,
        sealedText: canarySealed,
        safeField: 'giữ lại thông tin chẩn đoán an toàn',
      },
      'Kiểm tra log redact',
    );

    const output = chunks.join('');
    for (const secret of [
      canaryCookie,
      canaryAuth,
      canaryCsrf,
      canaryPassword,
      canarySealed,
      'raw-token-961',
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain('[Redacted]');
    expect(output).toContain('giữ lại thông tin chẩn đoán an toàn');
  });
});
