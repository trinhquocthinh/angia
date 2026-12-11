import { QrCodeSvg } from '@src/shared/ui/QrCodeSvg';

export function InvitationQrCard({ url, name }: { url: string; name?: string }) {
  return (
    <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-border bg-accent-soft/60 p-5 text-center">
      <QrCodeSvg value={url} label={name ? `Mã QR mời ${name}` : 'Mã QR liên kết mời'} />
      <p className="text-caption text-text-secondary">
        Mở Camera điện thoại quét trực tiếp mã QR này để mở thẳng bằng Safari / Chrome (tránh lỗi chặn thông
        báo của ứng dụng nhắn tin).
      </p>
    </div>
  );
}
