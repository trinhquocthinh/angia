import type { FamilyUsage } from '@angia/contracts';
import { useState } from 'react';
import type { useUploadQueue } from '../../application/useUploadQueue';
import { RejectedFiles } from './RejectedFiles';
import { UploadActions } from './UploadActions';
import { UploadAddTile } from './UploadAddTile';
import { UploadDropZone } from './UploadDropZone';
import { UploadGrid } from './UploadGrid';
import { UploadPhotoTips } from './UploadPhotoTips';
import { UploadPickNotices } from './UploadPickNotices';
import { UploadStepper } from './UploadStepper';

type Props = {
  queue: ReturnType<typeof useUploadQueue>;
  usage: FamilyUsage | null;
  /** SPEC-030: lý do khóa chọn ảnh (dung lượng, ảnh/ngày). */
  blocked: string | null;
  profileChosen: boolean;
  selectedProfileName?: string | null | undefined;
  onPickProfile?: (() => void) | undefined;
  onSubmit: () => void;
  onRedact: (id: string) => void;
};

// Chọn ảnh, lưới ảnh đã chọn và thanh gửi dính đáy; khi đã có ảnh thì ẩn khung kéo thả lớn (giữ ô "+ Thêm ảnh khác").
export function UploadQueuePanel({
  queue,
  usage,
  blocked,
  profileChosen,
  selectedProfileName,
  onPickProfile,
  onSubmit,
  onRedact,
}: Props) {
  const [tooMany, setTooMany] = useState(false);
  const { summary } = queue;
  const sending = summary.active > 0;
  const currentStep = summary.total === 0 ? 1 : summary.needsRedaction > 0 ? 2 : 3;
  const pick = (files: File[]) => {
    if (!files.length) return;
    const result = queue.add(files);
    setTooMany(!result.ok);
    if (result.ok && result.firstEditableId) onRedact(result.firstEditableId);
  };
  return (
    <>
      <UploadStepper current={currentStep} />
      {summary.total === 0 && (
        <>
          <UploadDropZone
            disabled={sending || blocked !== null}
            blockedReason={sending ? null : blocked}
            onFiles={pick}
          />
          <UploadPhotoTips />
        </>
      )}
      <UploadPickNotices tooMany={tooMany} usage={usage} readyCount={summary.ready} />
      <UploadGrid
        items={queue.items}
        summary={summary}
        locked={sending}
        onRetry={() => queue.dispatch({ type: 'retry' })}
        onRemove={queue.remove}
        onRedact={onRedact}
        addMore={!sending && blocked === null && <UploadAddTile onFiles={pick} />}
      />
      <RejectedFiles
        items={queue.items}
        validCount={summary.total}
        onDismiss={() => queue.dispatch({ type: 'dismissRejected' })}
      />
      <UploadActions
        summary={summary}
        profileChosen={profileChosen}
        selectedProfileName={selectedProfileName}
        onPickProfile={onPickProfile}
        onSubmit={onSubmit}
      />
    </>
  );
}
