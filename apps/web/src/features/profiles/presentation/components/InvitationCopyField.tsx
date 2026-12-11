import { lazy, Suspense, useState } from 'react';
import { InvitationLinkInput } from './InvitationLinkInput';
import type { InvitationCreated } from '../../application/invitationPorts';
import { InvitationIcon } from './InvitationIcon';

// Tải động QR SVG để uqr không tăng kích thước gói khởi chạy (NFR-1).
const InvitationQrCard = lazy(() =>
  import('./InvitationQrCard').then((module) => ({ default: module.InvitationQrCard })),
);

function formatExpiry(expiresAt: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(expiresAt));
}

async function copyUrl(url: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(url);
    return 'Đã sao chép liên kết.';
  } catch {
    return 'Không thể sao chép tự động. Hãy chọn và sao chép link bên dưới.';
  }
}

async function shareOrCopyUrl(url: string, name?: string): Promise<string> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const shareData: ShareData = {
        title: name ? `Mời ${name} tham gia AN GEN` : 'Lời mời tham gia AN GEN',
        url,
        ...(name ? { text: `Mời ${name} mở liên kết này để xem lịch thuốc trên AN GEN.` } : {}),
      };
      await navigator.share(shareData);
      return 'Đã mở hộp chia sẻ.';
    } catch {
      // Người dùng hủy chia sẻ hoặc trình duyệt từ chối: rơi về sao chép.
    }
  }
  return copyUrl(url);
}

export function InvitationCopyField({ created, name }: { created: InvitationCreated; name?: string }) {
  const [message, setMessage] = useState('');
  const { url } = created;
  const copy = () => void copyUrl(url).then(setMessage);
  const share = () => void shareOrCopyUrl(url, name).then(setMessage);
  return (
    <div className="mt-5">
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="mt-5 h-[220px] rounded-2xl border border-border bg-accent-soft/60"
          />
        }
      >
        <InvitationQrCard url={url} {...(name ? { name } : {})} />
      </Suspense>
      <div className="mt-5 flex items-center justify-between gap-3">
        <label htmlFor="invitation-link" className="text-caption font-medium">
          Liên kết mời 1 chạm
        </label>
        <span className="flex items-center gap-1.5 text-caption text-accent">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
          />
          Link vừa tạo
        </span>
      </div>
      <InvitationLinkInput url={url} onCopy={copy} />
      <p className="mt-2 flex items-center gap-1.5 text-caption text-text-secondary">
        <InvitationIcon name="calendar" />
        <span>
          Liên kết có hiệu lực 7 ngày · dùng 1 lần. Hết hạn:{' '}
          <strong className="font-semibold">{formatExpiry(created.expiresAt)}</strong> (giờ Việt Nam).
        </span>
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={share}
          className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-caption font-semibold text-on-accent hover:bg-accent-hover"
        >
          Chia sẻ liên kết mời
        </button>
        <button
          type="button"
          onClick={copy}
          className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-caption font-semibold text-accent hover:bg-accent-soft"
        >
          <InvitationIcon name="copy" />
          Sao chép liên kết
        </button>
      </div>
      <p role="status" aria-live="polite" className="mt-2 text-body text-accent">
        {message}
      </p>
    </div>
  );
}
