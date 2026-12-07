import { revealStyle } from '@src/shared/ui/revealStyle';
import { useId, useState, type ChangeEvent, type DragEvent } from 'react';
import { UploadDropContent } from './UploadDropContent';

export const ACCEPT =
  '.jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif';

const ZONE_STATE = {
  disabled: 'cursor-not-allowed border-border bg-surface opacity-70',
  idle: 'border-border bg-surface hover:border-secondary/45 hover:bg-surface',
  // Con không nhận sự kiện kéo để dragleave không nháy khi lướt qua chữ/biểu tượng.
  over: 'scale-[1.01] cursor-copy border-accent/45 bg-accent-soft/50 shadow-stitch-md *:pointer-events-none',
};

function UploadFileInputs({
  libraryInputId,
  cameraInputId,
  disabled,
  onFiles,
}: {
  libraryInputId: string;
  cameraInputId: string;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}) {
  const pickFromInput = (event: ChangeEvent<HTMLInputElement>) => {
    onFiles([...(event.target.files ?? [])]);
    event.target.value = '';
  };
  return (
    <>
      <input
        id={libraryInputId}
        type="file"
        multiple
        accept={ACCEPT}
        disabled={disabled}
        className="sr-only"
        onChange={pickFromInput}
      />
      <input
        id={cameraInputId}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled}
        className="sr-only"
        onChange={pickFromInput}
      />
    </>
  );
}

export function UploadDropZone({
  disabled,
  blockedReason = null,
  onFiles,
}: {
  disabled: boolean;
  /** SPEC-030: lý do khóa do quota gia đình; null = khóa vì đang gửi. */
  blockedReason?: string | null;
  onFiles: (files: File[]) => void;
}) {
  const libraryInputId = useId();
  const cameraInputId = useId();
  const [over, setOver] = useState(false);
  const drag = (event: DragEvent, active: boolean) => {
    event.preventDefault();
    setOver(active && !disabled);
  };
  return (
    <div
      onDragEnter={(event) => drag(event, true)}
      onDragOver={(event) => drag(event, true)}
      onDragLeave={(event) => drag(event, false)}
      onDrop={(event) => {
        drag(event, false);
        if (!disabled) onFiles([...event.dataTransfer.files]);
      }}
      aria-disabled={disabled}
      style={revealStyle(5)}
      className={`doc-bento-card angia-modal-reveal group flex flex-col items-center justify-center gap-1.5 border-2 border-dashed p-8 text-center transition-[background-color,border-color,box-shadow,scale] duration-200 ease-out focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus motion-reduce:transition-none max-sm:p-6 ${
        ZONE_STATE[disabled ? 'disabled' : over ? 'over' : 'idle']
      }`}
    >
      <UploadFileInputs
        libraryInputId={libraryInputId}
        cameraInputId={cameraInputId}
        disabled={disabled}
        onFiles={onFiles}
      />
      <UploadDropContent
        over={over}
        disabled={disabled}
        blockedReason={blockedReason}
        libraryInputId={libraryInputId}
        cameraInputId={cameraInputId}
      />
    </div>
  );
}
