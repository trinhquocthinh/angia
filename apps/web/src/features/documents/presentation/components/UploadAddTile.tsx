import type { ChangeEvent } from 'react';
import { MAX_FILES_PER_PICK } from '../../application/uploadQueue';
import { ACCEPT } from './UploadDropZone';

// Ô cuối lưới ảnh: chọn thêm hoặc chụp thêm (trên mobile) mà không phải cuộn lại vùng thả ảnh.
export function UploadAddTile({ onFiles }: { onFiles: (files: File[]) => void }) {
  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    onFiles([...(event.target.files ?? [])]);
    event.target.value = '';
  };
  return (
    <div className="flex h-full min-h-44 flex-col items-center justify-center gap-2.5 rounded-3xl border-2 border-dashed border-border bg-accent-soft/65 p-4 text-center transition-colors duration-200 hover:border-secondary/45 hover:bg-accent-soft motion-reduce:transition-none">
      <label className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
        <input type="file" multiple accept={ACCEPT} className="sr-only" onChange={handlePick} />
        <span className="doc-clay-tile-sm mb-0.5 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-reduce:transition-none">
          <img
            src="/images/documents/doc-drop-photo.svg"
            alt=""
            width={24}
            height={24}
            loading="lazy"
            aria-hidden="true"
          />
        </span>
        <span className="text-caption font-semibold text-accent">Thêm ảnh khác</span>
        <span className="text-caption text-text-secondary">Tối đa {MAX_FILES_PER_PICK} ảnh mỗi lần chọn</span>
      </label>
      <label className="upload-mobile-camera-btn min-h-11 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-center text-caption leading-snug font-semibold text-on-accent shadow-stitch-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={handlePick} />
        <img
          src="/images/documents/doc-camera-upload.svg"
          alt=""
          width={16}
          height={16}
          loading="lazy"
          aria-hidden="true"
          className="shrink-0"
        />
        Chụp thêm ảnh
      </label>
    </div>
  );
}
