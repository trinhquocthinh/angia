import { EncryptionKeyUnavailableError, loadHealthMasterKeys, sealQueueMailText } from '@angia/crypto';
import { describe, expect, it, vi } from 'vitest';
import { TEST_WORKER_MASTER_KEYS } from '@src/shared/test/workerTestMasterKeys.js';
import { handleSendTransactionalEmailJob } from './handleSendTransactionalEmailJob.js';

const message = {
  to: 'reader@example.test',
  subject: 'Thông báo riêng',
  text: 'Mở https://example.test/account',
};

function setup(masterKeys = TEST_WORKER_MASTER_KEYS) {
  const mailer = { send: vi.fn(async () => undefined) };
  const logger = { info: vi.fn(), error: vi.fn() };
  return { mailer, logger, handle: handleSendTransactionalEmailJob(mailer, logger, masterKeys) };
}

describe('Xử lý email giao dịch', () => {
  it('TC-880: gửi đúng một lần và chỉ log jobId khi thành công', async () => {
    const { mailer, logger, handle } = setup();
    await handle({ id: 'j1', data: { ...message, password: 'không gửi' } });
    expect(mailer.send).toHaveBeenCalledExactlyOnceWith(message);
    expect(logger.info).toHaveBeenCalledExactlyOnceWith({ jobId: 'j1' }, expect.any(String));
    expect(logger.error).not.toHaveBeenCalled();
    for (const value of Object.values(message))
      expect(JSON.stringify(logger.info.mock.calls)).not.toContain(value);
  });

  it('TC-960: giải mã sealedText bằng KEK_queue (gồm xoay vòng k1 -> k2,k1) ngay trước khi gửi SMTP', async () => {
    const rotated = loadHealthMasterKeys({
      masterKeysEnv: `k2:${Buffer.alloc(32, 0x99).toString('base64')},k1:${Buffer.alloc(32, 0x66).toString('base64')}`,
    });
    const secretMessage = {
      to: 'reader@example.test',
      subject: 'Đặt lại mật khẩu AN GIA',
      text: 'https://angia.example/reset-password#token=secret_worker_960',
    };
    const sealedText = sealQueueMailText(TEST_WORKER_MASTER_KEYS, secretMessage);
    const { mailer, logger, handle } = setup(rotated);

    await handle({
      id: 'j-sealed',
      data: { to: secretMessage.to, subject: secretMessage.subject, sealedText },
    });
    expect(mailer.send).toHaveBeenCalledExactlyOnceWith(secretMessage);
    expect(logger.info).toHaveBeenCalledExactlyOnceWith({ jobId: 'j-sealed' }, expect.any(String));
    expect(logger.error).not.toHaveBeenCalled();
  });

  it.each([{ to: undefined }, { to: 'sai' }, { subject: undefined }])(
    'TC-880: payload sai %j không gửi, không retry và không log nội dung',
    async (invalid) => {
      const { mailer, logger, handle } = setup();
      await expect(handle({ id: 'j2', data: { ...message, ...invalid } })).resolves.toBeUndefined();
      expect(mailer.send).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ jobId: 'j2' }, expect.any(String));
      expect(logger.info).not.toHaveBeenCalled();
      const logs = JSON.stringify(logger.error.mock.calls);
      for (const value of [...Object.values(message), 'subject', 'text', '"to"'])
        expect(logs).not.toContain(value);
    },
  );

  it('TC-960: từ chối payload plaintext chứa #token= hoặc sealedText sai AAD, chỉ log jobId không PII', async () => {
    const tokenText = 'https://angia.example/reset-password#token=leak960';
    const sealed = sealQueueMailText(TEST_WORKER_MASTER_KEYS, {
      to: 'victim@example.test',
      subject: 'Xác minh email AN GIA',
      text: tokenText,
    });
    for (const bad of [
      { to: 'victim@example.test', subject: 'Xác minh email AN GIA', text: tokenText },
      { to: 'attacker@example.test', subject: 'Xác minh email AN GIA', sealedText: sealed },
    ]) {
      const { mailer, logger, handle } = setup();
      await expect(handle({ id: 'j-bad', data: bad })).resolves.toBeUndefined();
      expect(mailer.send).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ jobId: 'j-bad' }, expect.any(String));
      const logs = JSON.stringify(logger.error.mock.calls);
      for (const pii of ['victim@example.test', 'attacker@example.test', 'leak960', sealed])
        expect(logs).not.toContain(pii);
    }
  });

  it('TC-960: thiếu kek_id ném EncryptionKeyUnavailableError để pg-boss retry và không log PII', async () => {
    const otherRing = loadHealthMasterKeys({
      masterKeysEnv: `k2:${Buffer.alloc(32, 0x99).toString('base64')}`,
    });
    const sealed = sealQueueMailText(TEST_WORKER_MASTER_KEYS, {
      to: 'victim@example.test',
      subject: 'Đặt lại mật khẩu AN GIA',
      text: 'https://angia.example/reset-password#token=retry960',
    });
    const { mailer, logger, handle } = setup(otherRing);
    await expect(
      handle({
        id: 'j-missing',
        data: { to: 'victim@example.test', subject: 'Đặt lại mật khẩu AN GIA', sealedText: sealed },
      }),
    ).rejects.toThrow(EncryptionKeyUnavailableError);
    expect(mailer.send).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('TC-880: ném lại lỗi SMTP cho pg-boss retry, không log PII trong lỗi', async () => {
    const { mailer, logger, handle } = setup();
    const error = new Error(JSON.stringify(message));
    mailer.send.mockRejectedValueOnce(error);
    await expect(handle({ id: 'j3', data: message })).rejects.toBe(error);
    expect(logger.error).not.toHaveBeenCalled();
    expect(logger.info).not.toHaveBeenCalled();
  });
});
