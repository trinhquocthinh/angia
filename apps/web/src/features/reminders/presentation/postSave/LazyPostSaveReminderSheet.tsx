import { lazy, Suspense } from 'react';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import type { PostSavePrescriptionItem } from '../../application/postSaveReminderPlan';

const Sheet = lazy(() =>
  import('./PostSaveReminderSheet').then((module) => ({ default: module.PostSaveReminderSheet })),
);

type Props = {
  profile: ProfileListItem | null;
  session: ProfileSession;
  items: readonly PostSavePrescriptionItem[] | null;
  onDone: () => void;
};

// Tải động Sheet bật lịch nhắc sau lưu đơn để không tăng gói ban đầu của /review/$documentId (TC-861).
export function LazyPostSaveReminderSheet({ profile, session, items, onDone }: Props) {
  if (!profile || !items) return null;
  return (
    <Suspense fallback={null}>
      <Sheet profile={profile} session={session} items={items} onDone={onDone} />
    </Suspense>
  );
}
