import { lazy, Suspense, useState } from 'react';
import type { SourceDocument } from '../../application/reviewPorts';
import { useScrollIntoViewOnMount } from '../../application/useScrollIntoViewOnMount';
import { documentImageUrl } from '../../infrastructure/createReviewRepository';
import '../review-mobile-sticky.css';
import { DocumentIcon } from './DocumentIcon';
import { DocumentImageViewer } from './DocumentImageViewer';

const DocumentImageFullscreen = lazy(() =>
  import('./DocumentImageFullscreen').then((module) => ({ default: module.DocumentImageFullscreen })),
);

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

function MobileCollapsedBar({
  src,
  turns,
  sizeText,
  controlsId,
  onExpandStage,
  onOpenFullscreen,
}: {
  src: string;
  turns: number;
  sizeText: string;
  controlsId: string;
  onExpandStage: () => void;
  onOpenFullscreen: () => void;
}) {
  return (
    <div className="review-mobile-collapsed-bar flex-wrap items-center justify-between gap-2 lg:hidden">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-border bg-accent-soft">
          <img
            src={src}
            alt=""
            aria-hidden="true"
            draggable={false}
            style={turns ? { transform: `rotate(${turns * 90}deg)` } : undefined}
            className="h-full w-full object-cover select-none"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-caption font-semibold text-accent">Hình chụp giấy tờ</p>
          <p className="truncate text-caption tabular-nums text-text-secondary">JPG · {sizeText} · Đã che</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          aria-expanded="false"
          aria-controls={controlsId}
          onClick={onExpandStage}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-border bg-accent-soft px-3 text-caption font-semibold text-accent transition-colors hover:bg-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Mở ảnh
          <DocumentIcon name="chevronDown" size={16} />
        </button>
        <button
          type="button"
          aria-label="Xem toàn màn hình"
          onClick={onOpenFullscreen}
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <DocumentIcon name="expand" size={18} />
        </button>
      </div>
    </div>
  );
}

function PanelHeader({
  hasImage,
  canSticky,
  sizeText,
  controlsId,
  onCollapse,
}: {
  hasImage: boolean;
  canSticky: boolean;
  sizeText: string;
  controlsId: string;
  onCollapse: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-text-secondary">
      <span className="flex items-center gap-2 text-body font-semibold text-accent">
        <span
          className="profile-porcelain-tile hidden h-10 w-10 rounded-xl sm:inline-flex"
          aria-hidden="true"
        >
          <img src="/images/documents/doc-photo.svg" alt="" width={24} height={24} loading="lazy" />
        </span>
        Hình chụp giấy tờ
      </span>
      <div className="flex items-center gap-1.5">
        {hasImage && (
          <span className="rounded-lg bg-surface-container px-2 py-1 text-caption font-semibold tabular-nums text-text-secondary sm:px-2.5">
            JPG · {sizeText}
          </span>
        )}
        {canSticky && (
          <button
            type="button"
            aria-expanded="true"
            aria-controls={controlsId}
            onClick={onCollapse}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-2.5 text-caption font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:px-3 lg:hidden"
          >
            Thu gọn
            <DocumentIcon name="chevronUp" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

function PrivacyFootnote() {
  return (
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
  );
}

// Server chỉ giữ một bản đã che (BR-012/BR-041), JPEG nên trình duyệt nào cũng hiển thị được.
// Mobile (<1024px): ghim dính 2 nấc (mở đối chiếu / thu gọn); Desktop (≥1024px): cột trái sticky.
export function DocumentImagePanel({ document }: { document: SourceDocument }) {
  const [turns, setTurns] = useState(0);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [mobileStage, setMobileStage] = useState<'expanded' | 'collapsed'>('expanded');
  const panelRef = useScrollIntoViewOnMount<HTMLElement>(document.id);
  const canSticky = document.hasImage && !failed;
  const sizeText = sizeLabel(document.sizeBytes);
  const viewerBodyId = `review-image-body-${document.id}`;
  const viewerProps = {
    src: documentImageUrl(document.id),
    turns,
    onError: () => setFailed(true),
    onRotate: () => setTurns((turn) => (turn + 1) % 4),
  };

  return (
    <section
      ref={panelRef}
      aria-label="Hình chụp giấy tờ"
      data-mobile-sticky={canSticky ? 'true' : 'false'}
      data-mobile-stage={canSticky ? mobileStage : 'expanded'}
      className="review-image-panel flex scroll-mt-20 flex-col gap-3 overflow-hidden rounded-3xl bg-surface p-3.5 shadow-card"
    >
      {canSticky && (
        <MobileCollapsedBar
          src={viewerProps.src}
          turns={turns}
          sizeText={sizeText}
          controlsId={viewerBodyId}
          onExpandStage={() => setMobileStage('expanded')}
          onOpenFullscreen={() => setExpanded(true)}
        />
      )}
      <div id={viewerBodyId} className="review-mobile-expanded-content flex min-h-0 flex-1 flex-col gap-3">
        <PanelHeader
          hasImage={document.hasImage}
          canSticky={canSticky}
          sizeText={sizeText}
          controlsId={viewerBodyId}
          onCollapse={() => setMobileStage('collapsed')}
        />
        {!document.hasImage ? (
          <ImageNotice text="Ảnh đã được xóa để bảo vệ riêng tư" />
        ) : failed ? (
          <ImageNotice text="Không hiển thị được ảnh. Vui lòng tải lại trang." />
        ) : (
          <DocumentImageViewer {...viewerProps} onExpand={() => setExpanded(true)} />
        )}
        {document.hasImage && <PrivacyFootnote />}
      </div>
      {expanded && canSticky && (
        <Suspense fallback={null}>
          <DocumentImageFullscreen {...viewerProps} onClose={() => setExpanded(false)} />
        </Suspense>
      )}
    </section>
  );
}
