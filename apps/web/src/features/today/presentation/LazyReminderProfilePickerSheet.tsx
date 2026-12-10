import { lazy, Suspense } from 'react';
import type { ProfileListItem } from '@src/features/profiles/application/ports';

const Sheet = lazy(() =>
  import('./ReminderProfilePickerSheet').then((module) => ({ default: module.ReminderProfilePickerSheet })),
);

type Props = {
  open: boolean;
  profiles: readonly ProfileListItem[];
  hiddenUnconfirmedCount: number;
  onClose: () => void;
};

// Tải động Sheet chọn hồ sơ nhắc thuốc để không tăng gói ban đầu của màn Liều trong tuần.
export function LazyReminderProfilePickerSheet({ open, profiles, hiddenUnconfirmedCount, onClose }: Props) {
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <Sheet profiles={profiles} hiddenUnconfirmedCount={hiddenUnconfirmedCount} onClose={onClose} />
    </Suspense>
  );
}
