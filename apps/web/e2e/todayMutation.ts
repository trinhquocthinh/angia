import type { Route } from '@playwright/test';
import type { TodayState } from './todayState.js';

export async function todayMutation(route: Route, state: TodayState) {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  state.writes.push({ method: request.method(), csrf: request.headers()['x-csrf-token'] });
  if (state.writeError)
    return route.fulfill({
      status: 503,
      json: { error: { code: 'ERR_INTERNAL', message: 'Không thể cập nhật.' } },
    });
  const reminderId = path.split('/').at(-2);
  const confirmed = request.method() === 'POST';
  for (const day of state.week.days) {
    for (const profile of day.profiles) {
      for (const slot of profile.slots) {
        if (slot.reminderId !== reminderId) continue;
        slot.canConfirm = !confirmed;
        slot.canUndo = confirmed;
        slot.confirmation = confirmed
          ? {
              reminderId,
              profileId: profile.profileId,
              date: day.date,
              slot: slot.slot,
              confirmedBy: { accountId: state.session.account.id, displayName: 'Mẹ' },
              confirmedAt: '2026-11-11T00:32:00Z',
            }
          : null;
      }
    }
  }
  return route.fulfill({ status: 204 });
}
