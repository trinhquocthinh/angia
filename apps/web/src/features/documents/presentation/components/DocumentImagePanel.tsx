import { useState } from 'react';
import type { SourceDocument } from '../../application/reviewPorts';
import { useScrollIntoViewOnMount } from '../../application/useScrollIntoViewOnMount';
import { documentImageUrl } from '../../infrastructure/createReviewRepository';
import { DocumentIcon } from './DocumentIcon';
import { DocumentImageFullscreen } from './DocumentImageFullscreen';
import { DocumentImageViewer } from './DocumentImageViewer';

const sizeLabel = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

function ImageNotice({ text }: { text: string }) {
  return (
    <div className="flex min-h-48 flex-1 items-center justify-center rounded-2xl bg-accent-soft/80">
      <div className="flex max-w-xs flex-col items-center gap-3 p-6 text-center text-caption text-text-secondary">
        <DocumentIcon name="image" size={40} />
        <p>{text}</p>
      </div>
    </div>
  );
}

// Server chỉ giữ một bản đã che (BR-012), JPEG nên trình duyệt nào cũng hiển thị được.
// Desktop (xl): khung dính theo màn hình khi cuộn form dài, ảnh cuộn/phóng riêng bên trong.
export function DocumentImagePanel({ document }: { document: SourceDocument }) {
  const [turns, setTurns] = useState(0);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const panelRef = useScrollIntoViewOnMount<HTMLElement>(document.id);
  const rotate = () => setTurns((turn) => (turn + 1) % 4);
  const viewerProps = {
    src: documentImageUrl(document.id),
    turns,
    onError: () => setFailed(true),
    onRotate: rotate,
  };
  return (
    <section
      ref={panelRef}
      aria-label="Hình chụp giấy tờ"
      className="review-image-panel flex scroll-mt-20 flex-col gap-3 overflow-hidden rounded-3xl bg-surface p-3.5 shadow-card"
    >
      <div className="flex items-center justify-between gap-2 px-1 text-text-secondary">
        <span className="flex items-center gap-2.5 text-body font-semibold text-accent">
          <span className="profile-porcelain-tile h-10 w-10 rounded-xl" aria-hidden="true">
            <img src="/images/documents/doc-photo.svg" alt="" width={24} height={24} loading="lazy" />
          </span>
          Hình chụp giấy tờ
        </span>
        {document.hasImage && (
          <span className="rounded-lg bg-surface-container px-2.5 py-1 text-caption font-semibold tabular-nums text-text-secondary">
            JPG · {sizeLabel(document.sizeBytes)}
          </span>
        )}
      </div>
      {!document.hasImage ? (
        <ImageNotice text="Ảnh đã được xóa để bảo vệ riêng tư" />
      ) : failed ? (
        <ImageNotice text="Không hiển thị được ảnh. Vui lòng tải lại trang." />
      ) : (
        <DocumentImageViewer {...viewerProps} onExpand={() => setExpanded(true)} />
      )}
      {document.hasImage && (
        <p className="flex items-center gap-2 rounded-xl bg-accent-soft/75 px-3 py-2 text-caption text-text-secondary">
          <img
            src="/images/profiles/profile-shield-check.svg"
            alt=""
            width={18}
            height={18}
            loading="lazy"
            aria-hidden="true"
            className="shrink-0"
          />
          Đây là bản đã che. AN GEN không lưu ảnh chưa che.
        </p>
      )}
      {expanded && document.hasImage && !failed && (
        <DocumentImageFullscreen {...viewerProps} onClose={() => setExpanded(false)} />
      )}
    </section>
  );
}
