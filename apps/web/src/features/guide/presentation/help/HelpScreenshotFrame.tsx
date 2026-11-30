import { useEffect, useRef, useState } from 'react';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import type { GuideScreenshotSlug, GuideViewport } from '../../domain/guideTypes';

interface HelpScreenshotFrameProps {
  slug: GuideScreenshotSlug;
  label: string;
  alt: string;
  viewport: GuideViewport;
  onSelectViewport: (viewport: GuideViewport) => void;
  tip?: string | undefined;
}

interface ImageState {
  src: string;
  status: 'loading' | 'loaded' | 'error';
}

function ViewportSwitch({
  viewport,
  onSelectViewport,
}: {
  viewport: GuideViewport;
  onSelectViewport: (viewport: GuideViewport) => void;
}) {
  return (
    <div role="group" aria-label="Chế độ xem ảnh minh họa" className="help-viewport-switch">
      <button
        type="button"
        aria-pressed={viewport === 'desktop'}
        className={`help-viewport-btn${viewport === 'desktop' ? ' help-viewport-btn-active' : ''}`}
        onClick={() => onSelectViewport('desktop')}
      >
        Máy tính
      </button>
      <button
        type="button"
        aria-pressed={viewport === 'mobile'}
        className={`help-viewport-btn${viewport === 'mobile' ? ' help-viewport-btn-active' : ''}`}
        onClick={() => onSelectViewport('mobile')}
      >
        Điện thoại
      </button>
    </div>
  );
}

export function HelpScreenshotFrame({
  slug,
  label,
  alt,
  viewport,
  onSelectViewport,
  tip,
}: HelpScreenshotFrameProps) {
  const src = `/images/guide/${slug}-${viewport}.png`;
  const imgRef = useRef<HTMLImageElement>(null);
  const [imageState, setImageState] = useState<ImageState>({ src, status: 'loading' });
  const status = imageState.src === src ? imageState.status : 'loading';

  useEffect(() => {
    const img = imgRef.current;
    if (!img || !img.complete) return;
    setImageState({ src, status: img.naturalWidth > 0 ? 'loaded' : 'error' });
  }, [src]);

  return (
    <figure className="help-shot-frame">
      <div className="help-shot-bar">
        <figcaption className="help-shot-label">
          <AdminIcon name="menu_book" size={16} />
          <span>{label}</span>
        </figcaption>
        <ViewportSwitch viewport={viewport} onSelectViewport={onSelectViewport} />
      </div>
      <div className={`help-shot-stage help-shot-stage-${viewport}`}>
        {status === 'loading' && <div className="help-shot-skeleton" aria-hidden="true" />}
        {status === 'error' ? (
          <div role="status" className="help-shot-error">
            Chưa tải được ảnh minh họa cho chế độ này.
          </div>
        ) : (
          <img
            ref={imgRef}
            key={src}
            src={src}
            alt={alt}
            width={viewport === 'desktop' ? 1280 : 390}
            height={viewport === 'desktop' ? 800 : 844}
            loading="lazy"
            decoding="async"
            className={`help-shot-img${status === 'loaded' ? ' help-shot-img-ready' : ''}`}
            onLoad={() => setImageState({ src, status: 'loaded' })}
            onError={() => setImageState({ src, status: 'error' })}
          />
        )}
      </div>
      {tip && <p className="help-shot-tip">{tip}</p>}
    </figure>
  );
}
