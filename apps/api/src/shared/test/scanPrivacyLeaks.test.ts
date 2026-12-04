import { describe, expect, it } from 'vitest';
import {
  scanAuditMetadataAndEmails,
  type AuditMetadataRow,
  type PrivacyCanaries,
  type SentEmailRecord,
} from './scanPrivacyLeaks.js';

const APP_BASE_URL = 'https://angia.example/';

const CANARIES: PrivacyCanaries = {
  all: [
    'MatKhauBiMat880#A1!',
    'tok-session-880',
    'csrf-token-880',
    'invite-token-880',
    'verify-token-880',
    'reset-token-880',
    'LosartanCanary50mg',
    '148/94',
    '38.7',
    'Bà Ngoại Canary 880',
    'Đau Khớp Gối Canary 880',
  ],
  forEmail: [
    'MatKhauBiMat880#A1!',
    'tok-session-880',
    'csrf-token-880',
    'invite-token-880',
    'LosartanCanary50mg',
    '148/94',
    '38.7',
    'Bà Ngoại Canary 880',
    'Đau Khớp Gối Canary 880',
  ],
};

describe('TC-880: bộ quét rò rỉ dữ liệu sức khỏe và bí mật trong audit và email', () => {
  it('TC-880: trả về 0 vi phạm khi audit và email giao dịch hợp lệ', () => {
    const auditRows: AuditMetadataRow[] = [
      { action: 'family_created', metadata: {} },
      { action: 'account_locked', metadata: {} },
      { action: 'member_removed', metadata: { reason: 'removed_from_family' } },
    ];
    const sentEmails: SentEmailRecord[] = [
      {
        from: 'no-reply@angia.example',
        to: 'nguoi.dung@example.test',
        subject: 'Xác minh email AN GEN',
        text: 'Mở liên kết sau:\nhttps://angia.example/verify-email#token=verify-token-880\nXin cảm ơn.',
      },
      {
        from: 'no-reply@angia.example',
        to: 'nguoi.dung@example.test',
        subject: 'Đặt lại mật khẩu AN GEN',
        text: 'Liên kết đặt lại:\nhttps://angia.example/reset-password#token=reset-token-880',
        html: '',
      },
    ];
    const violations = scanAuditMetadataAndEmails({
      appBaseUrl: APP_BASE_URL,
      canaries: CANARIES,
      auditRows,
      sentEmails,
    });

    expect(violations).toEqual([]);
  });

  it('TC-880: phát hiện rò mật khẩu, token, tên thuốc, số đo, tên hồ sơ và đau nhức trong audit metadata', () => {
    const leakedSamples = [
      { action: 'account_locked', metadata: { detail: 'matkhaubimat880#a1!' } },
      { action: 'invitation_created', metadata: { token: 'INVITE-TOKEN-880' } },
      { action: 'member_role_changed', metadata: { note: 'Uống losartancanary50mg buổi sáng' } },
      { action: 'guardian_added', metadata: { bp: '148/94', temp: '38.7' } },
      { action: 'guardian_removed', metadata: { profile: 'bà ngoại canary 880' } },
      { action: 'account_unlocked', metadata: { pain: 'Đau Khớp Gối Canary 880' } },
    ];

    for (const row of leakedSamples) {
      const violations = scanAuditMetadataAndEmails({
        appBaseUrl: APP_BASE_URL,
        canaries: CANARIES,
        auditRows: [row],
        sentEmails: [],
      });
      expect(violations.some((v) => v.includes('canary'))).toBe(true);
    }
  });

  it('TC-880: phát hiện metadata không phải object, khoá lạ hoặc reason sai cho member_removed', () => {
    const invalidRows = [
      { action: 'account_locked', metadata: null as unknown as Record<string, unknown> },
      { action: 'account_locked', metadata: [] as unknown as Record<string, unknown> },
      { action: 'account_locked', metadata: { reason: 'removed_from_family' } },
      { action: 'member_removed', metadata: { reason: 'other_reason' } },
      { action: 'member_removed', metadata: { reason: 'removed_from_family', extra: 'x' } },
      { action: 'family_created', metadata: { key: 'v' } },
    ];

    for (const row of invalidRows) {
      const violations = scanAuditMetadataAndEmails({
        appBaseUrl: APP_BASE_URL,
        canaries: CANARIES,
        auditRows: [row],
        sentEmails: [],
      });
      expect(violations.length).toBeGreaterThan(0);
    }
  });

  it('TC-880: phát hiện rò bí mật hoặc dữ liệu sức khỏe trong subject và text email', () => {
    const leakedEmails = [
      { subject: 'Cảnh báo matkhaubimat880#a1!', text: 'Nội dung trung tính' },
      { subject: 'Xác minh', text: 'Phiên tok-session-880 hoặc csrf-token-880' },
      { subject: 'Mời nhà', text: 'Mã invite-token-880' },
      { subject: 'Đơn thuốc LosartanCanary50mg', text: 'Nội dung trung tính' },
      { subject: 'Số đo 148/94', text: 'Nhiệt độ 38.7' },
      { subject: 'Thông báo', text: 'Hồ sơ bà ngoại canary 880 - đau khớp gối canary 880' },
    ];

    for (const mail of leakedEmails) {
      const violations = scanAuditMetadataAndEmails({
        appBaseUrl: APP_BASE_URL,
        canaries: CANARIES,
        auditRows: [],
        sentEmails: [{ from: 'no-reply@angia.example', to: 'a@example.test', ...mail }],
      });
      expect(violations.some((v) => v.includes('canary'))).toBe(true);
    }
  });

  it('TC-880: phát hiện URL lạ trong text email và trường html khác rỗng', () => {
    const strangeUrls = [
      'https://evil.example/verify-email#token=abc',
      'https://angia.example/health-profiles/123',
      'https://angia.example/verify-email?token=abc',
      'http://angia.example/reset-password#token=abc',
    ];

    for (const url of strangeUrls) {
      const violations = scanAuditMetadataAndEmails({
        appBaseUrl: APP_BASE_URL,
        canaries: CANARIES,
        auditRows: [],
        sentEmails: [
          {
            from: 'no-reply@angia.example',
            to: 'a@example.test',
            subject: 'Xác minh email AN GEN',
            text: `Truy cập ${url}`,
          },
        ],
      });
      expect(violations.some((v) => v.includes('URL'))).toBe(true);
    }

    const htmlViolations = scanAuditMetadataAndEmails({
      appBaseUrl: APP_BASE_URL,
      canaries: CANARIES,
      auditRows: [],
      sentEmails: [
        {
          from: 'no-reply@angia.example',
          to: 'a@example.test',
          subject: 'Xác minh email AN GEN',
          text: 'https://angia.example/verify-email#token=ok',
          html: '<p>Không được gửi HTML</p>',
        },
      ],
    });
    expect(htmlViolations.some((v) => v.includes('html'))).toBe(true);
  });
});
