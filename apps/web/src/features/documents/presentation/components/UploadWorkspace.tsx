import { Link } from '@tanstack/react-router';
import '@src/shared/ui/modal-motion.css';
import { useState } from 'react';
import type { FamilyUsage } from '@angia/contracts';
import type { HealthProfile } from '@src/features/profiles/application/ports';
import type { DocumentType, DocumentUploader } from '../../application/ports';
import type { RedactionSuggester } from '../../application/redactionSuggestionPorts';
import { useLeaveWarning } from '../../application/useLeaveWarning';
import { useUploadQueue } from '../../application/useUploadQueue';
import { aiQueueBlockReason, usageBlockReason } from '../../application/familyUsageState';
import { shouldWarnOnLeave, type UploadItem } from '../../application/uploadQueue';
import { useOpenUploadedDocument } from '../../application/useOpenUploadedDocument';
import { useUploadProfileChoice } from '../../application/useUploadProfileChoice';
import { ProfileChoices } from './ProfileChoices';
import { QuickProfilePickDialog } from './QuickProfilePickDialog';
import { UploadManualLink } from './UploadManualLink';
import { UploadIntro } from './UploadIntro';
import { UploadQueuePanel } from './UploadQueuePanel';
import { UploadRedactionStudio } from './UploadRedactionStudio';
import './upload-motion.css';

type UploadWorkspaceProps = {
  uploader: DocumentUploader;
  /** SPEC-083: null khi API tắt gợi ý vùng che (`features.redactionSuggestions`). */
  suggester: RedactionSuggester | null;
  csrfToken: string;
  profiles: HealthProfile[];
  usage: FamilyUsage | null;
  loading: boolean;
  error: boolean;
  retry: () => void;
  initialProfileId?: string | undefined;
  initialType?: DocumentType | undefined;
};

// Che xong một ảnh thì mở tiếp ảnh chưa che kế tiếp (KH-2 §3 bước 2: lần lượt từng ảnh).
const nextToRedact = (items: UploadItem[], doneId: string) =>
  items.find((item) => item.id !== doneId && item.status === 'needs_redaction')?.id ?? null;

// SPEC-083: tắt → không truyền. API kiểm đồng thuận theo hồ sơ: chưa có hồ sơ nhận ảnh thì `run` null
// và trình che cho chọn hồ sơ đã đồng thuận ngay tại nút.
const suggestProps = (
  suggester: RedactionSuggester | null,
  ready: HealthProfile | undefined,
  csrf: string,
  profiles: HealthProfile[],
  choose: (id: string) => void,
) =>
  suggester && {
    suggest: {
      run: ready
        ? (image: Blob, signal: AbortSignal) => suggester.suggest(ready.id, image, csrf, signal)
        : null,
      choices: profiles.filter((profile) => profile.consentStatus === 'confirmed'),
      onChooseProfile: choose,
    },
  };

// SPEC-084: ảnh nắn của mục đang che; đổi/bỏ ảnh nắn đi qua hàng đợi để thu hồi object URL đúng chỗ.
const scanProps = (queue: ReturnType<typeof useUploadQueue>, item: UploadItem) => ({
  scanned: Boolean(item.scan),
  onScanned: (blob: Blob) => queue.scan(item.id, blob),
  onUnscan: () => queue.unscan(item.id),
});

function UploadLimitNotice({
  usage,
  manualProfileId,
}: {
  usage: FamilyUsage | null;
  manualProfileId: string | null;
}) {
  const reason = usage && (usageBlockReason(usage) ?? aiQueueBlockReason(usage, 0));
  if (!reason) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-danger-soft/75 px-4 py-3 text-caption font-medium text-danger"
    >
      <span>{reason}</span>
      {usage?.aiOcr?.exhausted && manualProfileId && (
        <Link
          to="/profiles/$profileId/manual"
          params={{ profileId: manualProfileId }}
          search={{ type: 'prescription' }}
          className="font-semibold text-accent underline"
        >
          Nhập tay
        </Link>
      )}
    </div>
  );
}

function UploadWorkspaceStage({
  editing,
  queue,
  suggester,
  ready,
  csrfToken,
  profiles,
  usage,
  chooseProfile,
  onPickProfile,
  onSubmit,
  onEdit,
}: {
  editing: UploadItem | undefined;
  queue: ReturnType<typeof useUploadQueue>;
  suggester: RedactionSuggester | null;
  ready: HealthProfile | undefined;
  csrfToken: string;
  profiles: HealthProfile[];
  usage: FamilyUsage | null;
  chooseProfile: (id: string) => void;
  onPickProfile: () => void;
  onSubmit: () => void;
  onEdit: (id: string | null) => void;
}) {
  if (editing?.previewUrl) {
    return (
      <UploadRedactionStudio
        key={`${editing.id}:${editing.scan?.url ?? ''}`}
        item={{ ...editing, previewUrl: editing.previewUrl }}
        {...suggestProps(suggester, ready, csrfToken, profiles, chooseProfile)}
        scan={scanProps(queue, editing)}
        aiExhausted={usage?.aiOcr?.exhausted ?? false}
        aiReason={usage?.aiOcr?.reason}
        aiBlockedReason={usage ? aiQueueBlockReason(usage, queue.summary.aiReady) : null}
        onDone={(blob, edits, sendToAi) => {
          queue.redact(editing.id, blob, edits, sendToAi);
          onEdit(nextToRedact(queue.items, editing.id));
        }}
        onClose={() => onEdit(null)}
      />
    );
  }
  return (
    <UploadQueuePanel
      queue={queue}
      usage={usage}
      blocked={usage ? usageBlockReason(usage) : null}
      profileChosen={Boolean(ready)}
      selectedProfileName={ready?.displayName ?? null}
      onPickProfile={onPickProfile}
      onSubmit={onSubmit}
      onRedact={(id) => {
        queue.dispatch({ type: 'reopen', id });
        onEdit(id);
      }}
    />
  );
}

export function UploadWorkspace(props: UploadWorkspaceProps) {
  const { uploader, suggester, csrfToken, profiles, usage, initialProfileId, initialType, ...status } = props;
  const queue = useUploadQueue(uploader, csrfToken);
  const { ready, chooseProfile, selectedType, setDeclaredType } = useUploadProfileChoice(
    profiles,
    initialProfileId,
    initialType,
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pickingProfile, setPickingProfile] = useState(false);
  useLeaveWarning(shouldWarnOnLeave(queue.summary));
  useOpenUploadedDocument(queue.summary);
  const editing = queue.items.find((item) => item.id === editingId);
  const submitForProfile = (profileId: string) => {
    const effectiveType = chooseProfile(profileId);
    setPickingProfile(false);
    queue.submit(profileId, effectiveType);
  };
  return (
    <>
      <UploadIntro />
      <UploadLimitNotice usage={usage} manualProfileId={ready?.id ?? null} />
      <ProfileChoices
        profiles={profiles}
        {...status}
        profileId={ready?.id ?? null}
        locked={queue.summary.active > 0}
        onProfile={chooseProfile}
        declaredType={selectedType}
        onType={setDeclaredType}
      />
      <UploadManualLink profileId={ready?.id ?? null} />
      <UploadWorkspaceStage
        editing={editing}
        queue={queue}
        suggester={suggester}
        ready={ready}
        csrfToken={csrfToken}
        profiles={profiles}
        usage={usage}
        chooseProfile={chooseProfile}
        onPickProfile={() => setPickingProfile(true)}
        onSubmit={() => ready && queue.submit(ready.id, selectedType)}
        onEdit={setEditingId}
      />
      {pickingProfile && (
        <QuickProfilePickDialog
          profiles={profiles}
          readyCount={queue.summary.ready}
          onChooseAndSubmit={submitForProfile}
          onClose={() => setPickingProfile(false)}
        />
      )}
    </>
  );
}
