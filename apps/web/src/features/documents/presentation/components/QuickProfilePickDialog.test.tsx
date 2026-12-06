import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { HealthProfile } from '@src/features/profiles/application/ports';

vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: unknown }) => children }));
const { UploadActions } = await import('./UploadActions');
const { QuickProfilePickDialog } = await import('./QuickProfilePickDialog');

const profile = (
  id: string,
  displayName: string,
  consentStatus: HealthProfile['consentStatus'],
): HealthProfile => ({
  heightCm: null,
  weightKg: null,
  id,
  familyId: 'f',
  displayName,
  birthYear: 1962,
  vitalsEnabled: null,
  consentConfirmedAt: null,
  consentConfirmedBy: null,
  consentBasis: null,
  consentStatus,
  consentSource: consentStatus === 'confirmed' ? 'invitation' : null,
  consentRespondentName: null,
  createdAt: '2026-10-06T00:00:00Z',
});

describe('Chọn hồ sơ nhanh khi quên chọn "Của ai?" trước khi gửi ảnh', () => {
  it('cho phép bấm nút Chọn hồ sơ để gửi thay vì disable im lặng khi đã che xong ảnh', () => {
    const html = renderToStaticMarkup(
      <UploadActions
        summary={{ needsRedaction: 0, ready: 2, total: 2, done: 0, active: 0 }}
        profileChosen={false}
        onPickProfile={() => undefined}
        onSubmit={() => undefined}
      />,
    );
    expect(html).toContain('Chọn hồ sơ để gửi (2 ảnh)');
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Chọn hồ sơ để gửi/);
  });

  it('hộp thoại chọn nhanh chỉ liệt kê hồ sơ đã xác nhận đồng ý và nút Gửi ngay', () => {
    const html = renderToStaticMarkup(
      <QuickProfilePickDialog
        profiles={[profile('me', 'Mẹ', 'confirmed'), profile('ba', 'Ba', 'pending')]}
        readyCount={2}
        onChooseAndSubmit={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(html).toContain('Chọn hồ sơ nhận ảnh');
    expect(html).toContain('Mẹ');
    expect(html).toContain('Gửi ngay');
    expect(html).toContain('1 hồ sơ chưa xác nhận đồng ý đang ẩn');
  });
});
